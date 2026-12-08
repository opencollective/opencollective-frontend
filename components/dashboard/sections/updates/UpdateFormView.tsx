import React from 'react';
import { gql, type MutationFunction, useLazyQuery, useMutation, useQuery } from '@apollo/client';
import dayjs from 'dayjs';
import {
  Field,
  type FieldInputProps,
  type FieldMetaProps,
  Form,
  Formik,
  type FormikHelpers,
  type FormikProps,
} from 'formik';
import { compact, isEmpty, pick, toString } from 'lodash-es';
import { ArrowLeft, BookCheck, BookDashed } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { FormattedMessage, useIntl } from 'react-intl';

import { UPDATE_NOTIFICATION_AUDIENCE, UpdateNotificationAudienceLabels } from '../../../../lib/constants/updates';
import { toIsoDateStr } from '../../../../lib/date-utils';
import { i18nGraphqlException, isOCError } from '../../../../lib/errors';
import FormPersister from '../../../../lib/form-persister';
import { formatFormErrorMessage, requireFields } from '../../../../lib/form-utils';
import { LOCAL_STORAGE_KEYS } from '../../../../lib/local-storage';
import { getDashboardRoute } from '../../../../lib/url-helpers';
import { cn, formatDate } from '../../../../lib/utils';
import type {
  AccountReferenceInput,
  DashboardCreateUpdateMutation,
  DashboardCreateUpdateMutationVariables,
  DashboardEditUpdateMutation,
  DashboardEditUpdateMutationVariables,
  DashboardPublishUpdateMutation,
  DashboardPublishUpdateMutationVariables,
  DashboardUnpublishUpdateMutation,
  DashboardUnpublishUpdateMutationVariables,
  UpdateAudience,
  UpdateDashboardAudienceQuery,
  UpdateDashboardAudienceQueryVariables,
  UpdateViewQuery,
  UpdateViewQueryVariables,
} from '@/lib/graphql/types/v2/graphql';

import Link from '../../../Link';
import { useModal } from '../../../ModalContext';
import RichTextEditor from '../../../RichTextEditor';
import StyledInputFormikField from '../../../StyledInputFormikField';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { Select, SelectContent, SelectItem, SelectTriggerMini, SelectValue } from '../../../ui/Select';
import { useToast } from '../../../ui/useToast';
import UpdateAudienceBreakdown from '../../../updates/UpdateAudienceBreakdown';
import { DashboardContext } from '../../DashboardContext';

import { MainColumn, SideColumn, SideColumnItem, TwoColumnContainer } from './common';
import { getRefetchQueries, updateFieldsFragment, updatesViewQuery } from './queries';

const CREATE_UPDATE_DEFAULT_VALUES = {
  notificationAudience: UPDATE_NOTIFICATION_AUDIENCE.NO_ONE,
  isPrivate: false,
  isChangelog: false,
  publish: false,
};

const publishUpdateMutation = gql`
  mutation DashboardPublishUpdate($id: String!, $notificationAudience: UpdateAudience) {
    publishUpdate(id: $id, notificationAudience: $notificationAudience) {
      id
      ...UpdateFields
    }
  }
  ${updateFieldsFragment}
`;

const unpublishUpdateMutation = gql`
  mutation DashboardUnpublishUpdate($id: String!) {
    unpublishUpdate(id: $id) {
      id
      ...UpdateFields
    }
  }
  ${updateFieldsFragment}
`;

const createUpdateMutation = gql`
  mutation DashboardCreateUpdate($update: UpdateCreateInput!) {
    createUpdate(update: $update) {
      id
      ...UpdateFields
    }
  }
  ${updateFieldsFragment}
`;

const editUpdateMutation = gql`
  mutation DashboardEditUpdate($update: UpdateUpdateInput!) {
    editUpdate(update: $update) {
      id
      ...UpdateFields
    }
  }
  ${updateFieldsFragment}
`;

const updateAudienceQuery = gql`
  query UpdateDashboardAudience($id: String!, $audience: UpdateAudience) {
    update(id: $id) {
      id
      userCanPublishUpdate
      publishedAt
      isPrivate
      makePublicOn
      audienceStats(audience: $audience) {
        id
        total
        hosted
        individuals
        organizations
        collectives
        coreContributors
      }
      account {
        id
        isHost
      }
    }
  }
`;

type DashboardUpdate = NonNullable<UpdateViewQuery['update']>;

type UpdateFormValues = Partial<
  Pick<DashboardUpdate, 'id' | 'title' | 'html' | 'isPrivate' | 'makePublicOn' | 'isChangelog'>
> & {
  notificationAudience?: UpdateAudience | UPDATE_NOTIFICATION_AUDIENCE | null;
  account?: AccountReferenceInput;
};

const FormBody = ({ update, accountSlug }: { update: UpdateViewQuery['update']; accountSlug: string }) => {
  const formPersister = React.useMemo(
    () => new FormPersister(`${LOCAL_STORAGE_KEYS.UPDATES_FORM_STATE}-${update?.id || 'newDraft'}-${accountSlug}`),
    [accountSlug, update],
  );
  const isEditing = !!update?.id;
  const isDraft = !update?.publishedAt;
  const initialValues = React.useMemo<UpdateFormValues>(
    () =>
      pick(
        update || formPersister.loadValues() || CREATE_UPDATE_DEFAULT_VALUES,
        'id',
        'title',
        'html',
        'isPrivate',
        'makePublicOn',
        'isChangelog',
        'notificationAudience',
      ),
    [update, formPersister],
  );

  const intl = useIntl();
  const router = useRouter();
  const { showConfirmationModal } = useModal();
  const { toast } = useToast();
  const { account } = React.useContext(DashboardContext);
  const [uploading, setUploading] = React.useState(false);

  const [createUpdate] = useMutation<DashboardCreateUpdateMutation, DashboardCreateUpdateMutationVariables>(
    createUpdateMutation,
  );
  // The `id` variable is not declared by the mutation, the API ignores it
  const [editUpdate] = useMutation<DashboardEditUpdateMutation, DashboardEditUpdateMutationVariables & { id?: string }>(
    editUpdateMutation,
    { variables: { id: update?.id } as DashboardEditUpdateMutationVariables & { id?: string } },
  );
  const [unpublishUpdate] = useMutation<DashboardUnpublishUpdateMutation, DashboardUnpublishUpdateMutationVariables>(
    unpublishUpdateMutation,
  );
  const [publishUpdate] = useMutation<DashboardPublishUpdateMutation, DashboardPublishUpdateMutationVariables>(
    publishUpdateMutation,
  );
  const [getAudienceData, { loading: audienceLoading }] = useLazyQuery<
    UpdateDashboardAudienceQuery,
    UpdateDashboardAudienceQueryVariables
  >(updateAudienceQuery);

  const refetchQueries = React.useMemo(
    () =>
      compact([
        ...getRefetchQueries(account),
        update && {
          query: updatesViewQuery,
          variables: { id: update.id },
        },
      ]),
    [account, update],
  );

  const handleSubmit = async (
    values: UpdateFormValues,
    formik: FormikHelpers<UpdateFormValues> | null,
    redirect = true,
  ): Promise<string | undefined> => {
    // Both mutations take an `update` variable and return the Update under their own name
    const action = (isEditing ? editUpdate : createUpdate) as MutationFunction<
      Partial<DashboardCreateUpdateMutation & DashboardEditUpdateMutation>,
      DashboardCreateUpdateMutationVariables | DashboardEditUpdateMutationVariables
    >;
    if (!isEditing) {
      values.account = { id: account.id };
    }
    try {
      const response = await action({
        // The form requires `title` and `html`, `id` is set when editing and `account` when creating
        variables: { update: values } as DashboardCreateUpdateMutationVariables | DashboardEditUpdateMutationVariables,
        refetchQueries,
      });
      toast({
        variant: 'success',
        message: isDraft ? (
          <FormattedMessage defaultMessage="Draft saved" id="draft.saved" />
        ) : (
          <FormattedMessage defaultMessage="Update saved" id="update.saved" />
        ),
      });
      formPersister.clearValues();
      // Apollo rejects on errors, so a resolved mutation has data
      const id = response.data!.createUpdate?.id || response.data!.editUpdate?.id;
      if (redirect === true) {
        router.push(getDashboardRoute(account, `updates/${id}`));
      } else {
        return id;
      }
    } catch (e) {
      toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
      if (!redirect) {
        throw e;
      }
    }
  };

  const handlePublish = async (formik: FormikProps<UpdateFormValues>) => {
    const values = formik.values;
    // `UPDATE_NOTIFICATION_AUDIENCE` and the generated enum have the same values
    const notificationAudience = values.notificationAudience as UpdateAudience;
    let id: string | undefined;
    try {
      id = await handleSubmit(values, null, false);
    } catch {
      return; // The error is already displayed in a toast by `handleSubmit`
    }

    // `handleSubmit` either throws or returns the saved update's id
    const { data } = await getAudienceData({ variables: { id: id!, audience: notificationAudience } });
    const audienceStats = data?.update?.audienceStats;
    showConfirmationModal({
      title: intl.formatMessage({
        defaultMessage: 'Are you sure you want to publish this update?',
        id: 'umr49S',
      }),
      description: <UpdateAudienceBreakdown audienceStats={audienceStats} />,
      confirmDisabled: !audienceStats, // Do not allow publishing if we were not able to fetch audience stats
      onConfirm: async () => {
        try {
          await publishUpdate({
            variables: { notificationAudience, id: id! },
            refetchQueries,
          });
          toast({
            variant: 'success',
            message: <FormattedMessage defaultMessage="Update published" id="update.published" />,
          });
          router.push(getDashboardRoute(account, `updates/${id}`));
        } catch (e) {
          toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
        }
      },
      onCancel: () => {
        router.push(getDashboardRoute(account, `updates/edit/${id}`));
      },
      confirmLabel: intl.formatMessage({ defaultMessage: 'Publish Update', id: 'Update.Publish.Title' }),
    });
  };

  const handleUnpublish = () =>
    showConfirmationModal({
      title: intl.formatMessage({
        defaultMessage: 'Are you sure you want to unpublish this update?',
        id: '6gmQrp',
      }),
      description: intl.formatMessage({
        defaultMessage:
          'This update will be moved back to drafts and will not be visible to the public. You can publish it again later.',
        id: 'update.unpublish.description',
      }),
      onConfirm: async () => {
        try {
          // Only offered for published updates
          await unpublishUpdate({ variables: { id: update!.id }, refetchQueries });
          toast({
            variant: 'success',
            message: <FormattedMessage defaultMessage="Update was unpublished" id="update.unpublished" />,
          });
        } catch (e) {
          toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
        }
      },
      confirmLabel: intl.formatMessage({ defaultMessage: 'Unpublish Update', id: 'Update.Unpublish.Title' }),
    });

  const handleStatePersistence = React.useMemo(
    () => (values: UpdateFormValues) => {
      const hasChanged = (Object.keys(values) as (keyof UpdateFormValues)[]).some(
        key => values[key] !== initialValues[key],
      );
      if (hasChanged) {
        formPersister.saveValues(values);
      }
      const errors = requireFields(values, ['title', 'html']);
      return errors;
    },
    [formPersister],
  );

  return (
    <Formik initialValues={initialValues} onSubmit={handleSubmit} validate={handleStatePersistence}>
      {formik => {
        let audienceOptions: UPDATE_NOTIFICATION_AUDIENCE[] = account.isHost
          ? // The enum's keys are its values
            (Object.keys(UPDATE_NOTIFICATION_AUDIENCE) as UPDATE_NOTIFICATION_AUDIENCE[])
          : [UPDATE_NOTIFICATION_AUDIENCE.FINANCIAL_CONTRIBUTORS, UPDATE_NOTIFICATION_AUDIENCE.NO_ONE];
        if (formik.values.isPrivate) {
          audienceOptions = audienceOptions.filter(audience => audience !== UPDATE_NOTIFICATION_AUDIENCE.NO_ONE);
        }
        return (
          <Form>
            <TwoColumnContainer>
              <MainColumn>
                <StyledInputFormikField
                  name="title"
                  label={<FormattedMessage id="Title" defaultMessage="Title" />}
                  required
                >
                  {({ field }) => <Input {...field} data-cy="update-title" className="grow" maxLength={255} />}
                </StyledInputFormikField>
                <Field name="html">
                  {({
                    field,
                    meta,
                  }: {
                    field: FieldInputProps<string> & { id?: string };
                    meta: FieldMetaProps<string>;
                  }) => (
                    <div>
                      <label htmlFor={field.id} className="mb-2 flex font-bold">
                        <FormattedMessage id="Update.Body" defaultMessage="Body" />
                      </label>
                      <RichTextEditor
                        kind="UPDATE"
                        {...field}
                        withStickyToolbar
                        toolbarOffsetY={0}
                        inputName={field.name}
                        editorMinHeight={300}
                        editorMaxHeight={'100%'}
                        defaultValue={field.value}
                        withBorders
                        data-cy="update-content-editor"
                        videoEmbedEnabled
                        setUploading={setUploading}
                        onChange={e => formik.setFieldValue(field.name, e.target.value)}
                      />
                      {uploading && (
                        <div className="mt-2 text-sm text-gray-500">
                          <FormattedMessage id="uploadImage.isUploading" defaultMessage="Uploading image..." />
                        </div>
                      )}
                      {meta.error && (
                        <div className="mt-2 text-xs text-red-500">
                          {isOCError(meta.error) ? formatFormErrorMessage(intl, meta.error) : meta.error}
                        </div>
                      )}
                    </div>
                  )}
                </Field>
              </MainColumn>
              <SideColumn>
                <div className="flex flex-col gap-2 md:flex-row xl:flex-col">
                  {isDraft ? (
                    <React.Fragment>
                      <Button
                        size="sm"
                        className="gap-1.5 text-nowrap"
                        onClick={() => handlePublish(formik)}
                        loading={audienceLoading}
                        data-cy="update-publish-btn"
                        disabled={!formik.isValid || formik.isSubmitting}
                      >
                        <BookCheck size="16px" />
                        <FormattedMessage defaultMessage="Publish" id="update.publish.btn" />
                      </Button>
                      <Button
                        type="submit"
                        size="sm"
                        variant="outline"
                        className="w-full gap-1.5 text-nowrap"
                        data-cy="update-save-draft-btn"
                        disabled={!formik.isValid}
                        loading={formik.isSubmitting}
                      >
                        <BookDashed size="16px" />
                        <FormattedMessage defaultMessage="Save Draft" id="YH2E7O" />
                      </Button>
                    </React.Fragment>
                  ) : (
                    <React.Fragment>
                      <Button
                        type="submit"
                        size="sm"
                        className="w-full gap-1.5 text-nowrap"
                        data-cy="update-save-btn"
                        loading={formik.isSubmitting}
                      >
                        <BookCheck size="16px" />
                        <FormattedMessage defaultMessage="Save Changes" id="SaveChanges" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full gap-1.5 text-nowrap"
                        onClick={handleUnpublish}
                        disabled={formik.isSubmitting}
                      >
                        <BookDashed size="16px" />
                        <FormattedMessage defaultMessage="Move to Drafts" id="uRbxVi" />
                      </Button>
                    </React.Fragment>
                  )}
                </div>
                <hr />
                <div className="flex flex-col gap-8">
                  {isEditing && (
                    <SideColumnItem>
                      {update.publishedAt ? (
                        <FormattedMessage id="PublishedOn" defaultMessage="Published on" />
                      ) : (
                        <FormattedMessage id="DraftedOn" defaultMessage="Drafted on" />
                      )}
                      {formatDate(update.publishedAt || update.updatedAt, {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </SideColumnItem>
                  )}
                  <SideColumnItem>
                    <FormattedMessage defaultMessage="Update type" id="jJmze4" />
                    <StyledInputFormikField name="isPrivate" labelFontSize="12px">
                      {({ field }) => (
                        <Select
                          value={formik.values.isChangelog ? 'changelog' : toString(field.value)}
                          onValueChange={value => {
                            if (value === 'changelog') {
                              formik.setFieldValue('isPrivate', false);
                              formik.setFieldValue('isChangelog', true);
                              formik.setFieldValue('notificationAudience', UPDATE_NOTIFICATION_AUDIENCE.NO_ONE);
                            } else {
                              const isPrivate = value === 'true';
                              formik.setFieldValue('isChangelog', false);
                              formik.setFieldValue('isPrivate', isPrivate);
                              if (isPrivate) {
                                if (formik.values.notificationAudience === UPDATE_NOTIFICATION_AUDIENCE.NO_ONE) {
                                  formik.setFieldValue('notificationAudience', audienceOptions[0]);
                                }
                                formik.setFieldValue('makePublicOn', null);
                              }
                            }
                          }}
                        >
                          <SelectTriggerMini
                            id={field.name}
                            className={cn('truncate', { 'border-red-500': field.error })}
                            data-cy="update-type-select"
                          >
                            <SelectValue />
                          </SelectTriggerMini>
                          <SelectContent>
                            <SelectItem data-cy="update-type-public" value="false">
                              <FormattedMessage defaultMessage="Public" id="Public" />
                            </SelectItem>
                            <SelectItem data-cy="update-type-private" value="true">
                              <FormattedMessage defaultMessage="Restricted" id="Restricted" />
                            </SelectItem>
                            {account.canHaveChangelogUpdates && (
                              <SelectItem value="changelog">
                                <FormattedMessage id="update.type.changelog" defaultMessage="Changelog Entry" />
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      )}
                    </StyledInputFormikField>
                  </SideColumnItem>
                  {formik.values.isPrivate && (
                    <SideColumnItem>
                      <FormattedMessage id="Update.MakePublicOn" defaultMessage="Automatically make public on" />
                      <StyledInputFormikField name="makePublicOn" labelFontSize="12px" flexGrow={1} required={false}>
                        {({ field }) => (
                          <Input
                            {...field}
                            onChange={e => {
                              const value = isEmpty(e.target.value) ? null : dayjs(e.target.value).toISOString();
                              formik.setFieldValue(field.name, value);
                            }}
                            value={formik.values.makePublicOn ? toIsoDateStr(new Date(formik.values.makePublicOn)) : ''}
                            type="date"
                            width="100%"
                            min={toIsoDateStr(new Date())}
                          />
                        )}
                      </StyledInputFormikField>
                    </SideColumnItem>
                  )}
                  {!formik.values.isChangelog && (
                    <SideColumnItem>
                      {formik.values.isPrivate ? (
                        <FormattedMessage
                          defaultMessage="Who should have access and be notified about this update?"
                          id="YdUvAv"
                        />
                      ) : (
                        <FormattedMessage defaultMessage="Who should be notified?" id="+JC301" />
                      )}

                      <StyledInputFormikField name="notificationAudience" labelFontSize="12px">
                        {({ field }) => (
                          <Select
                            {...field}
                            value={field.value}
                            onValueChange={value => formik.setFieldValue(field.name, value)}
                            disabled={!isDraft}
                          >
                            <SelectTriggerMini>
                              <SelectValue />
                            </SelectTriggerMini>
                            <SelectContent>
                              {audienceOptions.map(audience => (
                                <SelectItem value={audience} key={audience}>
                                  {UpdateNotificationAudienceLabels[audience]}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </StyledInputFormikField>
                    </SideColumnItem>
                  )}
                </div>
              </SideColumn>
            </TwoColumnContainer>
          </Form>
        );
      }}
    </Formik>
  );
};

const UpdateFormView = ({ updateId, accountSlug }: { updateId?: string | null; accountSlug: string }) => {
  const isEditing = !!updateId;
  const { account } = React.useContext(DashboardContext);
  const { data, loading } = useQuery<UpdateViewQuery, UpdateViewQueryVariables>(updatesViewQuery, {
    variables: {
      // Skipped when there is no `updateId`
      id: updateId!,
    },

    skip: !isEditing,
  });

  return (
    <div className="flex max-w-(--breakpoint-lg) flex-col-reverse xl:flex-row">
      <div className="flex flex-1 flex-col gap-6">
        <Link
          className="flex w-fit items-center text-sm text-gray-500"
          href={isEditing ? getDashboardRoute(account, `updates/${updateId}`) : getDashboardRoute(account, `updates`)}
        >
          <ArrowLeft size="14px" className="mr-1" />
          {isEditing ? (
            <FormattedMessage defaultMessage="Back to update" id="GdkxiL" />
          ) : (
            <FormattedMessage defaultMessage="Back to updates" id="isPw2F" />
          )}
        </Link>
        <h1 className="text-2xl font-bold">
          {isEditing ? (
            <FormattedMessage defaultMessage="Edit Update" id="wEQDC6" />
          ) : (
            <FormattedMessage defaultMessage="New Update" id="+S3jp9" />
          )}
        </h1>
        {!loading && <FormBody update={data?.update} accountSlug={accountSlug} />}
      </div>
    </div>
  );
};

export default UpdateFormView;

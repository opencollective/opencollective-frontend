import React from 'react';
import { useMutation } from '@apollo/client';
import { Image as ImageIcon } from '@styled-icons/boxicons-regular/Image';
import { AngleDoubleDown } from '@styled-icons/fa-solid/AngleDoubleDown';
import { cloneDeep, get, set } from 'lodash-es';
import { RotateCcw, Save, Upload } from 'lucide-react';
import ReactDropzone from 'react-dropzone';
import Cropper from 'react-easy-crop';
import { FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { upload } from '../../../lib/api';
import { formatErrorMessage, getErrorFromXhrUpload, i18nGraphqlException } from '../../../lib/errors';
import { API_V1_CONTEXT } from '../../../lib/graphql/helpers';
import { editCollectiveBackgroundMutation } from '../../../lib/graphql/v1/mutations';
import { useElementSize } from '../../../lib/hooks/useElementSize';
import { mergeRefs } from '../../../lib/react-utils';

import Container from '../../Container';
import ContainerOverlay from '../../ContainerOverlay';
import { DROPZONE_ACCEPT_IMAGES } from '../../Dropzone';
import { Box, Flex } from '../../Grid';
import StyledInputSlider from '../../StyledInputSlider';
import StyledModal, { ModalBody, ModalFooter, ModalHeader } from '../../StyledModal';
import { Span } from '../../Text';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/useToast';

import type HeroBackground from './HeroBackground';
import {
  BASE_HERO_HEIGHT,
  BASE_HERO_WIDTH,
  DEFAULT_BACKGROUND_CROP,
  getAlignedRight,
  getCrop,
  getZoom,
  StyledHeroBackground,
} from './HeroBackground';

const KEY_IMG_REMOVE = '__REMOVE__';

type UploadedImage = (File & { preview: string }) | typeof KEY_IMG_REMOVE;

const EmptyDropzoneContainer = styled.div`
  border: 2px dashed #c3c6cb;
  cursor: pointer;
  box-sizing: border-box;
  border-radius: 4px;
  height: 122px;
  text-align: center;
  background: white;
  display: flex;
  justify-content: center;
  align-items: center;

  &:hover:not(:disabled) {
    background: #f9f9f9;
    border-color: ${props => props.theme.colors.primary[300]};
  }

  &:focus {
    outline: 0;
    border-color: ${props => props.theme.colors.primary[500]};
  }
`;

type HeroBackgroundCropperModalProps = {
  onClose: () => void;
  collective: React.ComponentProps<typeof HeroBackground>['collective'] & {
    id: number;
    backgroundImage?: string | null;
  };
};

const HeroBackgroundCropperModal = ({ onClose, collective }: HeroBackgroundCropperModalProps) => {
  const [isSubmitting, setSubmitting] = React.useState(false); // Not using Apollo to have a common flag with file upload
  const intl = useIntl();
  const { toast } = useToast();
  const [editBackground] = useMutation(editCollectiveBackgroundMutation, { context: API_V1_CONTEXT });
  const containerSize = useElementSize({ defaultWidth: 600 });
  const [mediaSize, setMediaSize] = React.useState<{ width: number; height: number }>();
  const [crop, onCropChange] = React.useState(getCrop(collective));
  const [zoom, onZoomChange] = React.useState(getZoom(collective));
  const [isAlignedRight, setAlignedRight] = React.useState(getAlignedRight(collective));
  const [uploadedImage, setUploadedImage] = React.useState<UploadedImage | null>();
  const scale = containerSize.width / BASE_HERO_WIDTH;
  const transform = scale ? `scale(${scale})` : undefined;
  const minZoom = 0.25;
  const maxZoom = 5;
  const hasImage = Boolean(collective.backgroundImage ? uploadedImage !== KEY_IMG_REMOVE : uploadedImage);

  const onDrop = ([file]: File[]) => {
    onZoomChange(1);
    onCropChange(DEFAULT_BACKGROUND_CROP);
    setAlignedRight(true);
    setUploadedImage(Object.assign(file, { preview: URL.createObjectURL(file) }));
  };

  return (
    <StyledModal onClose={onClose} ignoreEscapeKey>
      <ModalHeader mb={3}>
        <Span fontSize="20px" fontWeight="500">
          <FormattedMessage defaultMessage="Add cover image" id="b4iDeN" />
        </Span>
      </ModalHeader>

      <ReactDropzone onDrop={onDrop} multiple={false} accept={DROPZONE_ACCEPT_IMAGES}>
        {({ isDragActive, isDragAccept, getRootProps, getInputProps, open }) => {
          const rootProps = getRootProps();
          return (
            <React.Fragment>
              <ModalBody>
                <Container position="relative" width="510px" maxWidth="100%">
                  <Container
                    position="relative"
                    height={BASE_HERO_HEIGHT * scale}
                    {...getRootProps()}
                    ref={mergeRefs([containerSize.ref, rootProps.ref])}
                    onClick={hasImage ? undefined : rootProps.onClick} // Invalidate click event if there's already an image
                  >
                    {isDragActive && (
                      <ContainerOverlay>
                        {isDragAccept ? (
                          <React.Fragment>
                            <Box mb={2}>
                              <AngleDoubleDown size="32px" />
                            </Box>
                            <FormattedMessage id="uploadImage.isDragActive" defaultMessage="Drop it like it's hot 🔥" />
                          </React.Fragment>
                        ) : (
                          <FormattedMessage
                            id="uploadImage.isDragReject"
                            defaultMessage="🚫 This file type is not accepted"
                          />
                        )}
                      </ContainerOverlay>
                    )}
                    <input data-cy="heroBackgroundDropzone" {...getInputProps()} />
                    {hasImage ? (
                      <Container
                        position="absolute"
                        width={BASE_HERO_WIDTH}
                        height={BASE_HERO_HEIGHT}
                        left={0}
                        top={0}
                        border="1px solid grey"
                        css={{ transform, transformOrigin: 'top left' }}
                      >
                        <StyledHeroBackground
                          data-cy="collective-background-image-styledBackground"
                          backgroundImage={collective.backgroundImageUrl}
                          isAlignedRight={isAlignedRight}
                          isEditing={hasImage}
                        >
                          <Cropper
                            image={
                              typeof uploadedImage === 'string'
                                ? undefined
                                : uploadedImage?.preview || collective.backgroundImageUrl
                            }
                            cropSize={{ width: BASE_HERO_WIDTH, height: BASE_HERO_HEIGHT }}
                            crop={crop}
                            zoom={zoom}
                            minZoom={minZoom}
                            maxZoom={maxZoom}
                            zoomSpeed={0.5}
                            restrictPosition={false}
                            onCropChange={onCropChange}
                            onZoomChange={onZoomChange}
                            onMediaLoaded={mediaSize =>
                              setMediaSize({ width: mediaSize.naturalWidth, height: mediaSize.naturalHeight })
                            }
                            style={{
                              containerStyle: { cursor: 'move' },
                            }}
                          />
                        </StyledHeroBackground>
                      </Container>
                    ) : (
                      <EmptyDropzoneContainer>
                        <Container maxWidth={268}>
                          <FormattedMessage
                            defaultMessage="Drag and drop your image or <Link>click here</Link> to select it."
                            id="IxEr/J"
                            values={{ Link: msg => <Span color="blue.500">{msg}</Span> }}
                          />
                        </Container>
                      </EmptyDropzoneContainer>
                    )}
                  </Container>

                  <Flex alignItems="center" justifyContent="center" mt={3}>
                    <ImageIcon size={14} color="#75777A" />
                    <StyledInputSlider
                      min={minZoom}
                      max={maxZoom}
                      value={zoom}
                      step="0.01"
                      onChange={e => onZoomChange(Number(e.target.value))}
                      mx={2}
                      width="200px"
                      disabled={!hasImage}
                    />
                    <ImageIcon size={22} color="#75777A" />
                  </Flex>
                </Container>
              </ModalBody>
              <ModalFooter>
                <Flex justifyContent="space-between" flexWrap="wrap" my={1}>
                  <Button variant="outline" size="sm" onClick={open} disabled={isSubmitting}>
                    <Upload size={16} className="mr-2" />
                    <FormattedMessage defaultMessage="Upload new image" id="v4BgXt" />
                  </Button>
                  <Flex flexWrap="wrap" flexDirection="row-reverse" width={['100%', 'auto']} gap="8px">
                    <Button
                      size="sm"
                      data-cy="heroBackgroundDropzoneSave"
                      className="min-w-[75px]"
                      loading={isSubmitting}
                      onClick={async () => {
                        setSubmitting(true);

                        // We intentionally use the raw image URL rather than image service here
                        // because the `backgroundImage` column is not supposed to store the
                        // images service address
                        let imgURL: string | null | undefined = collective.backgroundImage;
                        try {
                          // Upload image if changed or remove it
                          if (uploadedImage === KEY_IMG_REMOVE) {
                            imgURL = null;
                          } else if (uploadedImage) {
                            imgURL = await upload(uploadedImage, 'ACCOUNT_BANNER');
                          }
                        } catch (e) {
                          const error = getErrorFromXhrUpload(e);
                          toast({ variant: 'error', message: formatErrorMessage(intl, error) });
                          return;
                        } finally {
                          setSubmitting(false);
                        }

                        // Update settings
                        try {
                          const result = await editBackground({
                            variables: {
                              id: collective.id,
                              backgroundImage: imgURL,
                              // Settings are always defined on the accounts returned by the API
                              settings: set(cloneDeep(collective.settings!), 'collectivePage.background', {
                                crop,
                                zoom,
                                mediaSize,
                                isAlignedRight,
                              }),
                            },
                          });

                          // Reset
                          const base = get(result, 'data.editCollective.settings.collectivePage.background');
                          onCropChange((base && base.crop) || DEFAULT_BACKGROUND_CROP);
                          onZoomChange((base && base.zoom) || 1);
                          setUploadedImage(null);

                          // Show a toast and close the modal
                          toast({
                            variant: 'success',
                            title: <FormattedMessage defaultMessage="Cover updated" id="+cQ6YM" />,
                            message: (
                              <FormattedMessage
                                defaultMessage="The page might take a few seconds to fully update"
                                id="QaaW8s"
                              />
                            ),
                          });

                          onClose();
                        } catch (e) {
                          toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                    >
                      <Save size={16} className="mr-2" />
                      <FormattedMessage id="save" defaultMessage="Save" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={!hasImage || isSubmitting}
                      onClick={() => {
                        onCropChange(DEFAULT_BACKGROUND_CROP);
                        onZoomChange(1);
                        setUploadedImage(KEY_IMG_REMOVE);
                      }}
                    >
                      <RotateCcw size={16} className="mr-2" />
                      <FormattedMessage id="Reset" defaultMessage="Reset" />
                    </Button>
                  </Flex>
                </Flex>
              </ModalFooter>
            </React.Fragment>
          );
        }}
      </ReactDropzone>
    </StyledModal>
  );
};

export default HeroBackgroundCropperModal;

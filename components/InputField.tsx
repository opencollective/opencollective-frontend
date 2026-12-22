import React from 'react';
import { get, isNil } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { capitalize } from '../lib/utils';

import SocialLinksFormField from './edit-collective/SocialLinksFormField';
import PrivateInfoIcon from './icons/PrivateInfoIcon';
import { Switch } from './ui/Switch';
import CollectiveTagsInput from './CollectiveTagsInput';
import EditTags from './EditTags';
import { Box, Flex } from './Grid';
import InputTypeLocation from './InputTypeLocation';
import StyledButton from './StyledButton';
import StyledCheckbox from './StyledCheckbox';
import StyledInputGroup from './StyledInputGroup';
import StyledInputLocation from './StyledInputLocation';
import StyledSelect from './StyledSelect';
import StyledTextarea from './StyledTextarea';

type LabelProps = {
  label: React.ReactNode;
  isPrivate?: boolean;
};

const Label = ({ label, isPrivate }: LabelProps) => (
  <label className="text-sm font-bold">
    {label}&nbsp;{isPrivate && <PrivateInfoIcon />}
  </label>
);

/** `capitalize` ignores non-strings (returns an empty string) - kept as a typed helper */
const capitalizeLabel = (label: React.ReactNode): string => (typeof label === 'string' ? capitalize(label) : '');

type FieldGroupProps = {
  label?: React.ReactNode;
  help?: string;
  pre?: string;
  post?: string;
  after?: string;
  button?: React.ReactNode;
  className?: string;
  isPrivate?: boolean;
  name?: string;
  /** Rendering hint: `error` shows the error state */
  validationState?: string | null;
  onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onFocus?: (event: React.FocusEvent<HTMLInputElement>) => void;
} & Record<string, unknown>;

function FieldGroup({ label, help, pre, post, after, button, className, isPrivate, ...props }: FieldGroupProps) {
  const validationState = props.validationState === 'error' ? 'error' : null;
  delete props.validationState;

  props.key = props.key || props.name;

  const inputProps = { ...props };
  delete inputProps.children;

  if (className && className.match(/horizontal/)) {
    return (
      <Flex flexWrap="wrap" p={1}>
        <Box width={[1, 2 / 12]}>
          <Label label={label} isPrivate={isPrivate} />
        </Box>
        <Box width={[1, 10 / 12]}>
          <StyledInputGroup
            prepend={pre}
            append={post}
            error={validationState === 'error'}
            onWheel={e => {
              e.preventDefault();
              e.currentTarget.blur();
            }}
            {...inputProps}
            key={inputProps.key as React.Key}
          />
          {after && <div className="after">{after}</div>}
          {button && <StyledButton>{button}</StyledButton>}
          {help && <HelpBlock>{help}</HelpBlock>}
        </Box>
      </Flex>
    );
  } else {
    return (
      <Flex flexWrap="wrap" p={1}>
        {label && (
          <Box width={1}>
            <Label label={label} isPrivate={isPrivate} />
          </Box>
        )}
        <Box width={1}>
          <StyledInputGroup
            prepend={pre}
            append={post}
            error={validationState === 'error'}
            onWheel={e => {
              e.preventDefault();
              e.currentTarget.blur();
            }}
            {...inputProps}
            key={inputProps.key as React.Key}
          />
          {button && <StyledButton>{button}</StyledButton>}
        </Box>
        {help && <HelpBlock mt={1}>{help}</HelpBlock>}
      </Flex>
    );
  }
}

const InputFieldContainer = styled.div`
  label {
    margin-top: 5px;
    margin-bottom: 5px;
  }

  .horizontal label {
    padding-right: 15px;
    padding-left: 15px;
  }
`;

const HelpBlock = styled(Box)`
  color: ${props => props.theme.colors.black[600]};
  font-size: 0.75rem;
`;

type InputFieldValue = string | number | boolean | null | unknown[] | Record<string, unknown>;

type InputFieldProps = {
  name: string;
  label?: React.ReactNode;
  description?: string;
  isPrivate?: boolean;
  value?: InputFieldValue;
  defaultValue?: InputFieldValue;
  validate?: (value: InputFieldValue) => boolean;
  options?: Array<Record<string, unknown>> | Record<string, unknown>;
  context?: Record<string, unknown>;
  placeholder?: string;
  pre?: string;
  post?: string;
  button?: React.ReactNode;
  className?: string;
  type?: string;
  onChange: (value: InputFieldValue) => void;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  overflow?: string;
  required?: boolean;
  style?: React.CSSProperties;
  multiple?: boolean;
  closeOnSelect?: boolean;
  charCount?: number;
  maxLength?: number;
  step?: number | string;
  disabled?: boolean;
  min?: number;
  max?: number;
  focus?: boolean;
  help?: string;
  error?: string;
  formModified?: boolean;
  /** Rendered by the `component` type */
  component?: React.ComponentType<Record<string, unknown>>;
};

type InputFieldState = {
  value: InputFieldValue | undefined;
  validationState: string | null;
};

/**
 * @deprecated InputField is deprecated and should be avoided for new developments.
 * Please use the newer equivalents: `StyledInput`, `InputAmount`, etc.
 */
class InputField extends React.Component<InputFieldProps, InputFieldState> {
  constructor(props: InputFieldProps) {
    super(props);
    this.state = { value: props.value, validationState: null };
    this.handleChange = this.handleChange.bind(this);
  }

  componentDidUpdate(prevProps: InputFieldProps) {
    if (this.props.value !== prevProps.value) {
      this.setState({ value: this.props.value });
    }
  }

  input: React.ReactNode;

  validate(value: InputFieldValue | undefined) {
    if (!value) {
      return !this.props.required;
    }
    const type = this.props.type || 'text';
    if (this.props.validate && !type.match(/^date/)) {
      return this.props.validate(value as InputFieldValue);
    }
    switch (this.props.type) {
      case 'email':
        // Only text-like values reach this branch
        return (value as string).match(
          /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/,
        );
    }
    return true;
  }

  roundCurrencyValue(value: number) {
    if (value === null) {
      return null;
    } else if (get(this.props.options, 'step') === 1) {
      // Value must be an increment of 1, truncate the two last digits
      return Math.trunc(value / 100) * 100;
    }
    return value;
  }

  handleChange(value: InputFieldValue) {
    const { type, step } = this.props;
    if (type === 'number') {
      const parsed = step && parseFloat(String(step)) !== 1 ? parseFloat(String(value)) : parseInt(String(value));
      value = isNaN(parsed) ? null : parsed;
    } else if (type === 'currency') {
      value = this.roundCurrencyValue(value as number);
    }

    if (this.validate(value)) {
      this.setState({ validationState: null });
    } else {
      this.setState({ validationState: 'error' });
    }

    this.setState({ value });
    this.props.onChange(value);
  }

  render() {
    const field = this.props;
    let value = this.state.value;
    const horizontal = field.className && field.className.match(/horizontal/);
    switch (this.props.type) {
      case 'textarea': {
        value = value || this.props.defaultValue || '';
        // Textareas always receive text
        const textValue = value as string;
        let after;
        if (field.charCount) {
          if (field.maxLength) {
            after = `${field.maxLength - textValue.length} characters left`;
          } else {
            after = `${textValue.length} characters`;
          }
        }
        this.input = (
          <div>
            {horizontal && (
              <Flex flexWrap="wrap" p={1}>
                <Box width={[1, 2 / 12]}>
                  <Label label={capitalizeLabel(field.label)} />
                </Box>
                <Box width={[1, 10 / 12]}>
                  <StyledTextarea
                    width="100%"
                    className={field.className}
                    onChange={event => this.handleChange(event.target.value)}
                    placeholder={this.props.placeholder}
                    value={(this.state.value || this.props.defaultValue || '') as string}
                    maxLength={field.maxLength}
                  />
                  {after && <div className="after">{after}</div>}
                  {field.description && <HelpBlock>{field.description}</HelpBlock>}
                </Box>
              </Flex>
            )}
            {!horizontal && (
              <Flex flexWrap="wrap" p={1}>
                {field.label && (
                  <Box width={1}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                )}
                <Box width={1}>
                  <StyledTextarea
                    width="100%"
                    className={field.className}
                    onChange={event => this.handleChange(event.target.value)}
                    placeholder={this.props.placeholder}
                    value={(this.state.value || this.props.defaultValue || '') as string}
                    maxLength={field.maxLength}
                  />
                  {after && <div className="after">{after}</div>}
                  {field.description && <HelpBlock>{field.description}</HelpBlock>}
                </Box>
              </Flex>
            )}
          </div>
        );
        break;
      }

      case 'tags':
        this.input = (
          <div>
            {horizontal && (
              <Flex flexWrap="wrap" p={1}>
                <Box width={[1, 2 / 12]}>
                  <Label label={capitalizeLabel(field.label)} />
                </Box>
                <Box width={[1, 2 / 12]}>
                  <EditTags
                    {...({ ...field } as React.ComponentProps<typeof EditTags>)}
                    onChange={entries => field.onChange(entries.map(e => e.value))}
                  />
                </Box>
              </Flex>
            )}
            {!horizontal && (
              <Flex flexWrap="wrap" p={1}>
                {field.label && (
                  <Box width={1}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                )}
                {field.description && <HelpBlock p={1}>{field.description}</HelpBlock>}
                <Box width={1}>
                  <EditTags
                    {...({ ...field } as React.ComponentProps<typeof EditTags>)}
                    onChange={entries => field.onChange(entries.map(e => e.value))}
                  />
                </Box>
              </Flex>
            )}
          </div>
        );
        break;

      case 'collective-tags':
        this.input = (
          <div>
            {horizontal && (
              <Flex flexWrap="wrap" p={1}>
                <Box width={[1, 2 / 12]}>
                  <Label label={capitalizeLabel(field.label)} />
                </Box>
                <Box width={[1, 2 / 12]}>
                  <CollectiveTagsInput
                    {...({ ...field } as React.ComponentProps<typeof CollectiveTagsInput>)}
                    onChange={entries => field.onChange(entries.map(e => e.value))}
                  />
                </Box>
              </Flex>
            )}
            {!horizontal && (
              <Flex flexWrap="wrap" p={1}>
                {field.label && (
                  <Box width={1}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                )}
                {field.description && <HelpBlock p={1}>{field.description}</HelpBlock>}
                <Box width={1}>
                  <CollectiveTagsInput
                    {...({ ...field } as React.ComponentProps<typeof CollectiveTagsInput>)}
                    onChange={entries => field.onChange(entries.map(e => e.value))}
                  />
                </Box>
              </Flex>
            )}
          </div>
        );
        break;

      case 'component': {
        // Spread order: the props of the field (including its `onChange`) override the default handler
        const componentProps = Object.assign({ onChange: this.handleChange }, field, field.options);
        // The `component` type always comes with a component
        const FieldComponent = field.component!;
        this.input = (
          <div>
            {horizontal && (
              <Flex flexWrap="wrap" p={1}>
                <Box width={[1, 2 / 12]}>
                  <Label label={capitalizeLabel(field.label)} />
                </Box>
                <Box width={[1, 10 / 12]}>
                  <FieldComponent {...componentProps} />
                </Box>
              </Flex>
            )}
            {!horizontal && (
              <Flex flexWrap="wrap" p={1}>
                {field.label && (
                  <Box width={1}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                )}
                <Box width={1}>
                  <FieldComponent {...componentProps} />
                  {field.description && <HelpBlock>{field.description}</HelpBlock>}
                </Box>
              </Flex>
            )}
          </div>
        );
        break;
      }

      case 'location':
        this.input = (
          <Flex flexWrap="wrap" p={1}>
            {field.label && (
              <Box width={1}>
                <Label label={capitalizeLabel(field.label)} />
              </Box>
            )}
            <Box width={1}>
              <InputTypeLocation
                value={this.state.value || field.defaultValue}
                onChange={(location: InputFieldValue) => this.handleChange(location)}
                placeholder={field.placeholder}
                options={field.options}
              />
              {field.description && <HelpBlock>{field.description}</HelpBlock>}
            </Box>
          </Flex>
        );
        break;

      case 'address':
        this.input = (
          <Flex flexWrap="wrap" p={1}>
            {field.label && (
              <Box width={1}>
                <Label label={capitalizeLabel(field.label)} isPrivate={field.isPrivate} />
              </Box>
            )}
            <Box width={1}>
              <StyledInputLocation
                {...({
                  location: this.state.value || field.defaultValue,
                  onChange: event => this.handleChange(event),
                } as React.ComponentProps<typeof StyledInputLocation>)}
              />
              {field.description && <HelpBlock>{field.description}</HelpBlock>}
            </Box>
          </Flex>
        );
        break;
      case 'socialLinks':
        this.input = (
          <Box p={1}>
            <Box my="5px" fontWeight={700}>
              <FormattedMessage defaultMessage="Social Links" id="3bLmoU" />
            </Box>
            <SocialLinksFormField
              value={
                (this.state.value || field.defaultValue) as React.ComponentProps<typeof SocialLinksFormField>['value']
              }
              onChange={event => this.handleChange(event)}
              touched={field.formModified}
            />
          </Box>
        );
        break;
      case 'currency':
        value = value || field.defaultValue;
        value = typeof value === 'number' ? value / 100 : '';
        this.input = (
          <FieldGroup
            onChange={event => {
              return this.handleChange(
                event.target.value.length === 0 ? null : Math.round(Number(event.target.value) * 100),
              );
            }}
            type="number"
            pre={field.pre}
            post={field.post}
            name={field.name}
            disabled={field.disabled}
            step={get(field, 'options.step') || '0.01'}
            min={(field.min || 0) / 100}
            label={typeof field.label === 'string' ? `${capitalizeLabel(field.label)}` : field.label}
            help={field.description}
            placeholder={field.placeholder}
            className={`currency ${field.className}`}
            onFocus={event => event.target.select()}
            value={value}
          />
        );
        break;

      case 'select': {
        // `options` may also be an object, but the select branch always works with arrays
        const selectOptions = field.options as Array<Record<string, unknown>>;
        if (!selectOptions || selectOptions.length === 0) {
          // eslint-disable-next-line no-console
          console.warn('>>> InputField: options.length needs to be >= 1', field.options);
          return null;
        }

        const firstOptionValue =
          selectOptions[0].value !== undefined ? selectOptions[0].value : Object.keys(selectOptions[0])[0];

        let defaultValue;
        if (field.defaultValue) {
          let defaultOption;
          if (selectOptions[0].value !== undefined) {
            defaultOption = selectOptions.find(option => option.value === field.defaultValue);
            defaultValue = defaultOption;
          } else {
            defaultOption = selectOptions.find(option => Object.keys(option)[0] === field.defaultValue)!;
            // The default value comes from the options
            defaultValue = {
              key: Object.keys(defaultOption)[0],
              value: Object.keys(defaultOption)[0],
              label: Object.values(defaultOption)[0],
            };
          }
        } else {
          if (selectOptions[0].value !== undefined) {
            defaultValue = {
              key: selectOptions[0].value,
              value: selectOptions[0].value,
              label: selectOptions[0].label,
            };
          } else {
            defaultValue = {
              key: Object.keys(selectOptions[0])[0],
              value: Object.keys(selectOptions[0])[0],
              label: Object.values(selectOptions[0])[0],
            };
          }
        }

        const StyledSelectComponent = (
          <StyledSelect
            inputId={`input-field-${field.name}`}
            name={field.name}
            data-cy={field.name}
            {...({ type: 'select' } as React.ComponentProps<typeof StyledSelect>)}
            key={`${field.name}-${firstOptionValue}`} // make sure we instantiate a new component if first value changes
            placeholder={field.placeholder}
            className={field.className}
            defaultValue={defaultValue}
            disabled={field.disabled}
            isSearchable={selectOptions?.length > 15}
            options={
              selectOptions &&
              selectOptions.map(option => {
                const value = option.value !== undefined ? option.value : Object.keys(option)[0];
                const label = option.label || option[value as string];
                return { key: value, value: value, label: label };
              })
            }
            onChange={(option: unknown) => {
              // Every option has a value
              this.handleChange((option as { value: InputFieldValue }).value);
            }}
          />
        );

        this.input = (
          <div>
            {horizontal && (
              <div>
                <Flex flexWrap="wrap" p={1}>
                  <Box width={[1, 2 / 12]}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                  <Box width={[1, 10 / 12]}>{StyledSelectComponent}</Box>
                </Flex>
                {field.description && (
                  <Flex flexWrap="wrap" p={1}>
                    <Box width={[1, 2 / 12]} />
                    <Box width={[1, 10 / 12]}>
                      <HelpBlock>{field.description}</HelpBlock>
                    </Box>
                  </Flex>
                )}
              </div>
            )}
            {!horizontal && (
              <Flex flexWrap="wrap" p={1}>
                {field.label && (
                  <Box width={1}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                )}
                <Box width={1}>
                  {StyledSelectComponent}
                  {field.description && <HelpBlock>{field.description}</HelpBlock>}
                </Box>
              </Flex>
            )}
          </div>
        );
        break;
      }

      case 'checkbox':
        this.input = (
          <div>
            {horizontal && (
              <div>
                <Flex flexWrap="wrap" p={1}>
                  <Box width={[1, 2 / 12]}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                  <Box width={[1, 10 / 12]}>
                    <StyledCheckbox
                      name="input-checkbox"
                      defaultChecked={Boolean(field.defaultValue)}
                      onChange={event => this.handleChange(event.target.checked)}
                      label={field.description}
                    />
                  </Box>
                </Flex>
                {field.help && (
                  <Flex flexWrap="wrap" p={1}>
                    <Box width={[1, 2 / 12]} />
                    <Box width={[1, 10 / 12]}>
                      <HelpBlock>{field.help}</HelpBlock>
                    </Box>
                  </Flex>
                )}
              </div>
            )}
            {!horizontal && (
              <Flex flexWrap="wrap" p={1}>
                <Box width={1}>
                  <StyledCheckbox
                    name="input-checkbox"
                    defaultChecked={Boolean(field.defaultValue)}
                    onChange={event => this.handleChange(event.target.checked)}
                    label={field.description}
                  />
                  {field.help && <HelpBlock>{field.help}</HelpBlock>}
                </Box>
              </Flex>
            )}
          </div>
        );
        break;

      case 'switch':
        this.input = (
          <div>
            {horizontal && (
              <Flex flexWrap="wrap" p={1}>
                {field.label && (
                  <Box width={[1, 2 / 12]}>
                    <Label label={capitalizeLabel(field.label)} />
                  </Box>
                )}
                <Box width={[1, 10 / 12]}>
                  <Switch
                    name={field.name}
                    defaultChecked={Boolean(field.defaultValue)}
                    onCheckedChange={checked => this.handleChange(checked)}
                  />
                  {field.description && <HelpBlock>{field.description}</HelpBlock>}
                </Box>
              </Flex>
            )}
            {!horizontal && (
              <React.Fragment>
                {field.label && <Label label={capitalizeLabel(field.label)} />}
                <div className="switch">
                  <Switch
                    name={field.name}
                    defaultChecked={Boolean(field.defaultValue)}
                    onCheckedChange={checked => this.handleChange(checked)}
                  />
                  {field.description && <HelpBlock>{field.description}</HelpBlock>}
                </div>
              </React.Fragment>
            )}
          </div>
        );
        break;

      default: {
        this.input = (
          <FieldGroup
            onChange={event => this.handleChange(event.target.value)}
            onKeyDown={field.onKeyDown}
            type={field.type}
            pre={field.pre}
            post={field.post}
            button={field.button}
            name={field.name}
            maxLength={field.maxLength}
            disabled={field.disabled}
            label={field.label && `${capitalizeLabel(field.label)}`}
            help={field.description}
            autoFocus={field.focus}
            placeholder={field.placeholder}
            className={field.className}
            value={field.value}
            defaultValue={!isNil(field.defaultValue) ? field.defaultValue : ''}
            validationState={this.state.validationState}
            step={field.step}
            min={field.min}
            max={field.max}
            required={field.required}
            isPrivate={field.isPrivate}
            overflow={field.overflow}
            error={field.error}
          />
        );
        break;
      }
    }

    return (
      <InputFieldContainer
        className={`inputField ${this.props.className} ${this.props.name}`}
        key={`input-${this.props.name}`}
      >
        {this.input}
      </InputFieldContainer>
    );
  }
}

export default InputField;

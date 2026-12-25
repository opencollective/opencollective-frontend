import React from 'react';
import { themeGet } from '@styled-system/theme-get';
import { isEmpty } from 'lodash-es';
import { ArrowUp, Ban, Calendar, EyeOff, LoaderCircle, Pencil, TestTube2, UserCog } from 'lucide-react';
import type { FileRejection } from 'react-dropzone';
import { useDropzone } from 'react-dropzone';
import { styled } from 'styled-components';
import type { BorderProps, ColorProps, LayoutProps, SpaceProps } from 'styled-system';
import { border, color, layout, space } from 'styled-system';

import { CollectiveType, defaultImage } from '../lib/constants/collectives';
import { getAvatarBorderRadius, getCollectiveImage } from '../lib/image-utils';
import { UploadedFileKind } from '@/lib/graphql/types/v2/graphql';
import { useImageUploader } from '@/lib/hooks/useImageUploader';
import { cn } from '@/lib/utils';

import { Tooltip, TooltipContent, TooltipTrigger } from './ui/Tooltip';
import { HideAvatarFlagsTooltipContext } from './AvatarFlagsTooltipContext';
import { DROPZONE_ACCEPT_IMAGES } from './Dropzone';
import { FiscalHostNoteIndicator, FiscalHostNoteTooltipContent } from './FiscalHostNoteBadge';
import type { FlexProps } from './Grid';
import { Flex } from './Grid';
import { type HostBlockLike, HostBlockTooltipContent } from './HostBlockInfo';

const getInitials = (name: string) =>
  name.split(' ').reduce((result: string, value: string) => result + value.slice(0, 1).toUpperCase(), '');

const COLLECTIVE_TYPE_ICON: Partial<Record<string, React.ElementType>> = {
  [CollectiveType.EVENT]: Calendar,
  [CollectiveType.PROJECT]: TestTube2,
  ROOT: UserCog,
};

type StyledAvatarProps = SpaceProps &
  ColorProps &
  BorderProps &
  FlexProps &
  LayoutProps & {
    src?: string;
    type?: string;
    size?: string | number | (string | number)[];
    title?: string;
    backgroundSize?: string;
  };

// Loosely typed on purpose: callers pass their own props (`account`, `collective`...) through `styled`
const BaseAvatar = (
  props: Record<string, unknown> & { src?: string; backgroundSize?: string; style?: React.CSSProperties },
) => (
  <Flex
    style={{
      ...props.style,
      backgroundImage: props.src ? `url(${props.src})` : undefined,
      backgroundSize: props.backgroundSize || 'cover',
      backgroundColor: props.backgroundColor as string | undefined,
      color: props.color as string | undefined,
    }}
    {...(props as React.ComponentProps<typeof Flex>)}
  />
);

const StyledAvatar = styled(BaseAvatar)<StyledAvatarProps>`
  align-items: center;
  background-color: ${({ theme, type }) =>
    type === 'USER' || type === 'INDIVIDUAL' ? themeGet('colors.black.100')({ theme }) : 'none'};
  color: ${themeGet('colors.black.400')};
  background-position: center center;
  background-repeat: no-repeat;
  border-radius: ${({ type }) => getAvatarBorderRadius(type)};
  ${border}
  font-weight: 600;
  justify-content: center;
  overflow: hidden;
  width: 64px;
  height: 64px;
  flex-shrink: 0;
  ${color}
  ${space}
  ${layout}
`;

/**
 * Returns the max avatar height multiplied by 2 (for retina screens)
 */
const getImageHeightFromRadius = (radius: string | number | (string | number)[]): number | undefined => {
  const normalizeValue = (value: string | number) => (typeof value === 'string' ? parseInt(value, 10) : value);
  if (Array.isArray(radius)) {
    return !radius.length ? undefined : Math.max(...radius.map(normalizeValue)) * 2;
  } else {
    return normalizeValue(radius) * 2;
  }
};

const Avatar = ({
  collective = null,
  src = undefined,
  type: typeProp = 'USER',
  radius = 42,
  name = undefined,
  useIcon = false,
  children = null,
  displayTitle = true,
  ...styleProps
}: {
  collective?: {
    type?: string | null;
    name?: string | null;
    slug?: string | null;
    image?: string | null;
    isIncognito?: boolean | null;
    isGuest?: boolean | null;
    fiscalHostNote?: { type: 'WARNING' | 'INFO' | 'POSITIVE'; note?: string | null } | null;
    hostBlocks?: HostBlockLike[] | null;
  } | null;
  src?: string;
  type?: string | null;
  radius?: string | number | (string | number)[];
  name?: string | null;
  useIcon?: boolean;
  children?: React.ReactNode;
  displayTitle?: boolean;
  backgroundColor?: string;
  backgroundSize?: string;
  animationDuration?: number;
  className?: string;
  style?: React.CSSProperties;
} & Omit<React.ComponentProps<typeof StyledAvatar>, 'type' | 'name'>) => {
  const hideFlagsTooltip = React.useContext(HideAvatarFlagsTooltipContext);
  let type: string | null | undefined = typeProp;
  let child = children;
  const isIndividual = type === 'INDIVIDUAL' || type === 'USER';

  if (collective?.type === 'ROOT') {
    useIcon = true;
  }
  // Use collective object instead of props
  if (collective) {
    type = collective.type;
    name = collective.name;
    if (collective.isIncognito) {
      child = <EyeOff size={typeof radius === 'number' ? (radius <= 24 ? radius * 0.5 : radius * 0.4) : 16} />;
      Object.assign(styleProps, { backgroundColor: 'black.900', color: 'white.full' });
    } else if (collective.isGuest && shouldUseDefaultGuestAvatar(collective.name)) {
      src = defaultImage.GUEST;
    } else if (useIcon) {
      const Icon = type ? COLLECTIVE_TYPE_ICON[type] : undefined;
      if (Icon) {
        child = <Icon size={radius} />;
      }
    } else {
      src = getCollectiveImage(collective, { height: getImageHeightFromRadius(radius) });
    }
  }
  if (!src && !child) {
    if (isIndividual && !isEmpty(name)) {
      child = <span>{getInitials(name ?? '')}</span>;
    }
  }

  const fiscalHostNote = collective?.fiscalHostNote?.note ? collective.fiscalHostNote : null;
  const hostBlock = collective?.hostBlocks?.[0];
  const avatar = (
    <StyledAvatar
      size={radius}
      type={type ?? undefined}
      src={src}
      title={displayTitle ? (name ?? undefined) : undefined}
      {...styleProps}
    >
      {child}
    </StyledAvatar>
  );

  if (!fiscalHostNote && !hostBlock) {
    return avatar;
  }

  // `size` (styled-system) takes precedence over `radius` when both are passed.
  const avatarSize =
    typeof styleProps.size === 'number' ? styleProps.size : typeof radius === 'number' ? radius : undefined;
  // Tiny avatars (inline with text) read better as a plain colour dot than a scaled-down icon.
  const isSmallAvatar = avatarSize !== undefined && avatarSize <= 20;
  const indicatorSize = isSmallAvatar
    ? Math.max(3, Math.round(avatarSize * 0.2))
    : avatarSize !== undefined
      ? Math.max(12, Math.min(18, Math.round(avatarSize * 0.3)))
      : 12;

  const flaggedAvatar = (
    <span className="relative inline-flex shrink-0">
      {avatar}
      <span
        aria-hidden="true"
        data-cy={hostBlock ? 'avatar-blocked' : 'avatar-note'}
        className={
          isSmallAvatar
            ? cn('absolute -right-0.5 -bottom-0.5 rounded-full', hostBlock && '-right-1 -bottom-1 bg-background')
            : 'absolute -right-1 -bottom-1 rounded-full bg-background p-0.5 shadow-sm'
        }
      >
        {hostBlock ? (
          // Always an icon: a red dot would look like a warning note
          <Ban
            size={isSmallAvatar ? Math.max(8, Math.round(avatarSize * 0.5)) : indicatorSize}
            className="block text-red-600"
          />
        ) : (
          <FiscalHostNoteIndicator
            note={fiscalHostNote!}
            size={indicatorSize}
            variant={isSmallAvatar ? 'dot' : 'icon'}
          />
        )}
      </span>
    </span>
  );

  if (hideFlagsTooltip) {
    return flaggedAvatar;
  }

  return (
    <Tooltip delayDuration={100}>
      <TooltipTrigger asChild>{flaggedAvatar}</TooltipTrigger>
      <TooltipContent className="max-w-sm text-left">
        {hostBlock && <HostBlockTooltipContent block={hostBlock} />}
        {hostBlock && fiscalHostNote && <hr className="my-2 border-slate-600" />}
        {fiscalHostNote && <FiscalHostNoteTooltipContent note={fiscalHostNote} />}
      </TooltipContent>
    </Tooltip>
  );
};

const shouldUseDefaultGuestAvatar = (name: string | null | undefined) => {
  return !name || name === 'Guest';
};

/**
 * Similar to `Avatar`, but builds from a Contributor instead of a collective
 */
export const ContributorAvatar = ({
  contributor,
  radius,
  ...styleProps
}: {
  contributor: {
    name: string;
    image?: string | null;
    collectiveSlug: string;
    isIncognito: boolean;
    isGuest?: boolean | null;
    type: string;
  };
  radius: string | number | (string | number)[];
}) => {
  const image = contributor.isIncognito
    ? defaultImage.ANONYMOUS
    : contributor.isGuest && shouldUseDefaultGuestAvatar(contributor.name)
      ? defaultImage.GUEST
      : getCollectiveImage({ slug: contributor.collectiveSlug, imageUrl: contributor.image });

  return <StyledAvatar size={radius} type={contributor.type} src={image} title={contributor.name} {...styleProps} />;
};

/** A simple avatar for incognito users */
export const IncognitoAvatar = (avatarProps: Omit<React.ComponentProps<typeof StyledAvatar>, 'type' | 'src'>) => {
  return <StyledAvatar {...avatarProps} type={CollectiveType.USER} src={defaultImage.ANONYMOUS} />;
};

/** A simple avatar for guest users */
export const GuestAvatar = (avatarProps: Omit<React.ComponentProps<typeof StyledAvatar>, 'type' | 'src'>) => {
  return <StyledAvatar {...avatarProps} type={CollectiveType.USER} src={defaultImage.GUEST} />;
};

/** @component */
export default Avatar;

/**
 * Editable Avatar Field following new UI patterns
 */
export const EditAvatar = ({
  value,
  name,
  type,
  size,
  minSize,
  maxSize,
  onSuccess,
  onReject,
}: {
  value?: string;
  name?: string;
  type?: string;
  size: string | number;
  minSize?: number;
  maxSize?: number;
  onSuccess: ({ url }: { url: string }) => void;
  onReject?: ({ message }: { message: string }) => void;
}) => {
  const { uploadFiles, isUploading } = useImageUploader({
    isMulti: false,
    mockImageGenerator: () => `https://loremflickr.com/120/120/logo`,
    onSuccess,
    onReject,
    kind: UploadedFileKind.ACCOUNT_AVATAR,
    accept: DROPZONE_ACCEPT_IMAGES,
  });
  const onDropCallback = React.useCallback(
    (acceptedFiles: File[], fileRejections: FileRejection[]) => {
      uploadFiles(acceptedFiles, fileRejections);
    },
    [uploadFiles],
  );
  const isIndividual = type === 'INDIVIDUAL' || type === 'USER';
  const dropzoneParams = { accept: DROPZONE_ACCEPT_IMAGES, minSize, maxSize, multiple: false, onDrop: onDropCallback };
  const { getRootProps, getInputProps, isDragActive } = useDropzone(dropzoneParams);
  const dropProps = getRootProps();
  return (
    <div
      data-cy={`avatar-dropzone`}
      className="group relative cursor-pointer outline-none"
      style={{ height: size, width: size }}
      {...dropProps}
      role="button"
      tabIndex={0}
    >
      <input name={name} {...getInputProps()} />
      <Avatar
        size={size}
        className={cn(
          'relative ring-ring ring-offset-background transition-[color,box-shadow] duration-300 group-hover:ring-2 group-focus:ring-2 after:absolute after:size-[100%] after:bg-white/0 after:transition-colors after:duration-300 group-hover:after:bg-white/30',
          isUploading && 'opacity-30 ring-0!',
          isDragActive && 'ring-2 ring-primary after:bg-white/30',
        )}
        src={isIndividual ? value || '/static/images/sample-avatar.png' : value}
        backgroundSize={value ? undefined : '80%'}
        type={type || 'INDIVIDUAL'}
        name={name}
        displayTitle
      />
      <div
        className={cn(
          'absolute right-0 bottom-0 flex size-8 items-center justify-center rounded-full bg-white shadow-md transition-colors duration-300 group-hover:bg-primary group-focus:bg-primary',
          (isUploading || isDragActive) && 'bg-primary',
        )}
      >
        {isUploading ? (
          <LoaderCircle size={16} className="text-white motion-safe:animate-spin" />
        ) : isDragActive ? (
          <ArrowUp size={14} className="text-white" />
        ) : (
          <Pencil size={14} className="text-muted-foreground group-hover:text-white group-focus:text-white" />
        )}
      </div>
    </div>
  );
};

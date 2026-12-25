interface UserAvatarProps {
  username: string;
  avatarUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
}

const SIZE_MAP = {
  xs: "h-5 w-5 text-[10px]",
  sm: "h-7 w-7 text-xs",
  md: "h-8 w-8 text-xs",
  lg: "h-20 w-20 text-2xl",
};

export function UserAvatar({
  username,
  avatarUrl,
  size = "sm",
}: UserAvatarProps) {
  const sizeClass = SIZE_MAP[size];

  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={`${username} 的头像`}
        className={`${sizeClass} shrink-0 rounded-full border border-[#E5E9F0] bg-white object-cover`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-[#3B5BDB]/10 font-semibold text-[#3B5BDB]`}
    >
      {username.slice(0, 1).toUpperCase()}
    </span>
  );
}

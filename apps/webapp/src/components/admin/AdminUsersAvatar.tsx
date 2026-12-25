import { useState } from 'react';
import { apiClient } from '../../api/client';
import type { AdminUserItem } from '../../types';

export function UserAvatar({ user, large }: { user: AdminUserItem; large?: boolean }) {
  const [imgFailed, setImgFailed] = useState(false);
  const url = apiClient.getAdminUserAvatarUrl(user.id);
  const initial = (user.firstName ?? user.username ?? user.telegramId).slice(0, 1).toUpperCase();

  if (url && !imgFailed) {
    return (
      <img
        src={url}
        alt={user.firstName ?? user.telegramId}
        className={`user-avatar ${large ? 'user-avatar--lg' : ''}`}
        onError={() => {
          setImgFailed(true);
        }}
      />
    );
  }
  return <div className={`user-avatar ${large ? 'user-avatar--lg' : ''}`}>{initial}</div>;
}

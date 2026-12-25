import { ConfirmDialog } from './ConfirmDialog';

export type InboxConfirmKind = 'delete' | 'block' | 'report' | 'clearRead' | null;

export function InboxConfirmDialogs(props: {
  active: InboxConfirmKind;
  onClose: () => void;
  isSelectedBlocked: boolean;
  busyAction: boolean;
  onDelete: () => Promise<void>;
  onBlock: () => Promise<void>;
  onReport: () => Promise<void>;
  onDeleteAllRead: () => Promise<void>;
}) {
  const onOpenChange = (open: boolean) => {
    if (!open) props.onClose();
  };
  return (
    <>
      <ConfirmDialog
        open={props.active === 'delete'}
        onOpenChange={onOpenChange}
        title="حذف پیام"
        description="آیا از حذف این پیام از تاریخچه‌ات مطمئن هستی؟"
        confirmLabel="بله، حذف شود"
        loading={props.busyAction}
        onConfirm={() => {
          void props.onDelete();
        }}
      />
      <ConfirmDialog
        open={props.active === 'block'}
        onOpenChange={onOpenChange}
        title={props.isSelectedBlocked ? 'رفع بلاک فرستنده' : 'بلاک کردن فرستنده'}
        description={
          props.isSelectedBlocked
            ? 'آیا می‌خواهی محدودیت این فرستنده برداشته شود تا دوباره بتواند پیام بفرستد؟'
            : 'آیا از بلاک کردن این فرستنده مطمئن هستی؟ تا زمان رفع بلاک نمی‌تواند به تو پیام بدهد.'
        }
        confirmLabel={props.isSelectedBlocked ? 'بله، رفع بلاک' : 'بله، بلاک شود'}
        destructive={!props.isSelectedBlocked}
        loading={props.busyAction}
        onConfirm={() => {
          void props.onBlock();
        }}
      />
      <ConfirmDialog
        open={props.active === 'report'}
        onOpenChange={onOpenChange}
        title="گزارش پیام"
        description="آیا از ثبت گزارش تخلف برای این پیام مطمئن هستی؟ این گزارش برای بررسی مدیریت ارسال می‌شود."
        confirmLabel="بله، ثبت گزارش"
        loading={props.busyAction}
        onConfirm={() => {
          void props.onReport();
        }}
      />
      <ConfirmDialog
        open={props.active === 'clearRead'}
        onOpenChange={onOpenChange}
        title="پاک‌سازی پیام‌های خوانده‌شده"
        description="همه پیام‌هایی که قبلاً خوانده‌ای از تاریخچه پاک می‌شوند."
        confirmLabel="پاک‌سازی همه"
        loading={props.busyAction}
        onConfirm={() => {
          void props.onDeleteAllRead();
        }}
      />
    </>
  );
}

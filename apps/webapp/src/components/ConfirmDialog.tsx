import { Button, Dialog } from 'glisse';

/**
 * Reusable Glisse Liquid Glass confirmation dialog for destructive actions.
 */
export function ConfirmDialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  loading?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.title}
      description={props.description}
      actions={
        <div className="row" style={{ justifyContent: 'flex-end', width: '100%' }}>
          <Button
            size="sm"
            variant="glass"
            onClick={() => {
              props.onOpenChange(false);
            }}
          >
            انصراف
          </Button>
          <Button
            size="sm"
            variant={props.destructive === false ? 'filled' : undefined}
            destructive={props.destructive !== false}
            loading={props.loading}
            onClick={props.onConfirm}
          >
            {props.confirmLabel}
          </Button>
        </div>
      }
    />
  );
}

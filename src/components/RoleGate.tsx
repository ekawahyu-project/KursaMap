import { t } from '../i18n/id';
import { useAppStore } from '../store/useAppStore';
import type { Role } from '../types';

interface Props {
  required: Role;
}

export function RoleGate({ required }: Props) {
  const switchRole = useAppStore((s) => s.switchRole);
  const label = t.roles[required];

  return (
    <section className="mx-auto max-w-lg rounded-md border border-[#D4D2CC] bg-white p-6">
      <h1 className="text-xl font-bold text-[#18181B]">{t.roleGate.title(label)}</h1>
      <p className="mt-2 text-sm text-[#52525B]">{t.roleGate.body(label)}</p>
      <button
        type="button"
        onClick={() => switchRole(required)}
        className="mt-4 min-h-[44px] rounded bg-[#0F5C52] px-4 text-sm font-medium text-white hover:bg-[#0B473F]"
      >
        {t.roleGate.switch(label)}
      </button>
    </section>
  );
}

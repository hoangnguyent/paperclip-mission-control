import { useState } from "react";
import type { PersonView } from "../../shared/types.js";
import { useI18n } from "../i18n.js";
import { PANDAS, setPicture } from "../picture.js";

/**
 * Row of pandas in an agent's detail panel: one click changes the agent's picture in all of Paperclip.
 * No way back to Paperclip's own picture: every agent is a panda (picture.ts), so it would be a panda again at once.
 */
export function PicturePicker({ companyId, person, onChanged }: { companyId: string; person: PersonView; onChanged: (agentId: string, url: string | null) => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (url: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChanged(person.id, await setPicture(companyId, person.id, url, t));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("picture.failed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="of-pics" role="group" aria-label={t("picture.of", { name: person.name })}>
      <span className="of-meta">{t("picture.label")}</span>
      {PANDAS.map((p) => (
        <button key={p.name} type="button" disabled={busy} title={t("picture.panda", { colour: t(p.label) })} aria-label={t("picture.panda", { colour: t(p.label) })} onClick={() => void pick(p.url)}>
          <img src={p.url} alt="" width={34} height={34} />
        </button>
      ))}
      {error && <div className="of-error" role="alert">{error}</div>}
    </div>
  );
}

import { useState } from "react";
import type { PersonView } from "../../shared/types.js";
import { isStored, PANDAS, setPicture } from "../picture.js";

/** Row of pandas in an agent's detail panel: one click changes the agent's picture in all of Paperclip. */
export function PicturePicker({ companyId, person, onChanged }: { companyId: string; person: PersonView; onChanged: (agentId: string, url: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pick = async (url: string | null) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChanged(person.id, await setPicture(companyId, person.id, url));
    } catch (err) {
      setError(err instanceof Error ? err.message : "The picture could not be changed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="of-pics" role="group" aria-label={`Picture of ${person.name}`}>
      <span className="of-meta">Picture</span>
      {PANDAS.map((p) => (
        <button key={p.name} type="button" disabled={busy} title={`${p.name} panda`} aria-label={`${p.name} panda`} onClick={() => void pick(p.url)}>
          <img src={p.url} alt="" width={34} height={34} />
        </button>
      ))}
      {isStored(person.customAvatarUrl) && <button type="button" className="of-mini" disabled={busy} onClick={() => void pick(null)}>Reset</button>}
      {error && <div className="of-error" role="alert">{error}</div>}
    </div>
  );
}

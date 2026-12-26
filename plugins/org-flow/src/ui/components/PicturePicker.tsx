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
      setError(err instanceof Error ? err.message : "Chưa đổi được ảnh.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="of-pics" role="group" aria-label={`Ảnh của ${person.name}`}>
      <span className="of-meta">Ảnh</span>
      {PANDAS.map((p) => (
        <button key={p.name} type="button" disabled={busy} title={`Gấu trúc ${p.name}`} aria-label={`Gấu trúc ${p.name}`} onClick={() => void pick(p.url)}>
          <img src={p.url} alt="" width={34} height={34} />
        </button>
      ))}
      {isStored(person.customAvatarUrl) && <button type="button" className="of-mini" disabled={busy} onClick={() => void pick(null)}>Bỏ ảnh đã chọn</button>}
      {error && <div className="of-error" role="alert">{error}</div>}
    </div>
  );
}

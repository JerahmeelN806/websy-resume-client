import { useState } from "react";
import WorkspaceDialog from "../WorkspaceDialog";
import { useAchievements } from "../../hooks/useAchievements";
import { categories, categoryLabel, type Achievement } from "../../lib/career";
import type { ResumeExperience } from "../../types/resume";

export default function InsertAchievementDialog({ experience, close, insert }: {
  experience: ResumeExperience[]; close: () => void; insert: (entry: Achievement, experienceId?: string) => boolean;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [entry, setEntry] = useState<Achievement>();
  const [destination, setDestination] = useState("");
  const [message, setMessage] = useState("");
  const { result, error, loading } = useAchievements(search, category, page, refresh);
  return <WorkspaceDialog title="Insert from career library" onClose={close} className="wre-check">
    <label className="wd-field">Search saved entries<input type="search" value={search} maxLength={100} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
    <label className="wd-field">Category<select value={category} onChange={event => { setCategory(event.target.value); setPage(1); }}>
      <option value="">All categories</option>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {loading ? <p role="status">Loading your library…</p> : error ? <p role="alert">{error} <button type="button" className="wd-control" onClick={() => setRefresh(value => value + 1)}>Retry</button></p> : !result?.entries.length ? <p>No matching career entries.</p>
      : <div className="wre-version-list">{result.entries.map(item => <button key={item.id} type="button" aria-pressed={entry?.id === item.id} onClick={() => {
        setEntry(item); setDestination(""); setMessage("");
      }}><span><strong>{item.title}</strong><small>{categoryLabel(item.category)}</small></span></button>)}</div>}
    {result && result.pages > 1 && <div className="wl-pagination">
      <button type="button" className="wd-control" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
      <span>Page {page} of {result.pages}</span>
      <button type="button" className="wd-control" disabled={page >= result.pages || loading} onClick={() => setPage(page + 1)}>Next</button>
    </div>}
    {entry && <>
      {entry.content && <p>{entry.content}</p>}
      {["achievement", "work", "bullet"].includes(entry.category) && <label className="wd-field">Insert into<select value={destination} onChange={event => setDestination(event.target.value)}>
        <option value="">Achievements section</option>
        {experience.map(item => <option value={item.id} key={item.id}>{item.role || "Experience"}{item.company ? ` · ${item.company}` : ""}</option>)}
      </select></label>}
      {message && <p role="status">{message}</p>}
      <footer><button type="button" className="websy-button" onClick={() => {
        if (insert(entry, destination || undefined)) close();
        else setMessage("This entry is already in the selected section.");
      }}>Insert selected entry</button></footer>
    </>}
  </WorkspaceDialog>;
}

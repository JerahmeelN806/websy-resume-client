import type { CSSProperties } from "react";
import type { LetterData } from "../../lib/coverLetter";
import ResumeRichText from "./ResumeRichText";
import "./letterDocument.css";

export default function LetterDocument({ data }: { data: LetterData }) {
  const contacts = [data.email, data.phone, data.location].filter(value => value.trim());
  return <article className="letter-document" data-layout={data.layout} data-typeface={data.typeface}
    style={{ "--letter-accent": data.accent } as CSSProperties}>
    <header className="letter-sender">
      <h1>{data.name.trim() || "Your name"}</h1>
      {contacts.length > 0 && <ul aria-label="Contact details">{contacts.map((contact, index) => <li key={index}>{contact}</li>)}</ul>}
    </header>
    <div className="letter-message">
      {(data.manager || data.company || data.date) && <div className="letter-recipient">
        {data.date && <p className="letter-date">{data.date}</p>}{data.manager && <p>{data.manager}</p>}{data.company && <p>{data.company}</p>}
      </div>}
      {data.role && <h2>{data.role}</h2>}
      {data.salutation && <p className="letter-salutation">{data.salutation}</p>}
      {data.body && <ResumeRichText text={data.body} />}
      {data.closing && <p className="letter-closing">{data.closing}{data.name && <strong>{data.name}</strong>}</p>}
    </div>
  </article>;
}

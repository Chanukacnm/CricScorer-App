export default function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <main className="band">
      <div className="wrap">
        <h2>{title}</h2>
        <p className="note">{text}</p>
      </div>
    </main>
  );
}

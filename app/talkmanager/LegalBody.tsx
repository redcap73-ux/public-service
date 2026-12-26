import type { LegalBlock, LegalDoc } from "./legal";

function Block({ block }: { block: LegalBlock }) {
  if ("p" in block) return <p>{block.p}</p>;
  if ("h3" in block) return <h3>{block.h3}</h3>;
  if ("ol" in block) {
    return (
      <ol>
        {block.ol.map((item, index) =>
          typeof item === "string" ? (
            <li key={index}>{item}</li>
          ) : (
            <li key={index}>
              {item.text}
              <ul>
                {item.sub.map((sub) => (
                  <li key={sub}>{sub}</li>
                ))}
              </ul>
            </li>
          ),
        )}
      </ol>
    );
  }
  return (
    <div className="tm-legal-table">
      <table>
        <thead>
          <tr>
            {block.table.head.map((cell) => (
              <th key={cell} scope="col">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, cellIndex) => (cellIndex === 0 ? <th key={cellIndex} scope="row">{cell}</th> : <td key={cellIndex}>{cell}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 약관·처리방침 본문. 페이지 전체와 등록 화면의 펼침 상자에서 함께 씁니다. */
export default function LegalBody({ doc, headingLevel = 2 }: { doc: LegalDoc; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="tm-legal">
      {doc.intro.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {doc.sections.map((section) => (
        <section key={section.title}>
          <Heading>{section.title}</Heading>
          {section.blocks.map((block, index) => (
            <Block key={index} block={block} />
          ))}
        </section>
      ))}
    </div>
  );
}

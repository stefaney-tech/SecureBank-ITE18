// Small, dependency-free text PDF. Only ASCII is written to the PDF stream.
export function pdf(s: any) {
  const lines = [
    "SecureBank   /   Loan statement   /   PHP",
    s.name,
    s.generatedAt,
    s.id,
    s.kind +
      "   " +
      s.status +
      "   " +
      s.months +
      " months at " +
      s.rate +
      "% flat",
    "Principal " + s.principal + "   Remaining total " + s.remaining,
    "Next due " + (s.due?.toISOString().slice(0, 10) || "-"),
    "Installment / Due / Principal / Interest / Paid",
    ...s.installments.map((i: any) =>
      [
        i.number,
        i.due.toISOString().slice(0, 10),
        i.principal,
        i.interest,
        i.paid,
      ].join("    "),
    ),
    "Payment history / Date PHT / Amount / Reference",
    ...s.payments.map((p: any) =>
      [
        new Date(+p.createdAt + 28800000).toISOString().slice(0, 10),
        p.amount,
        p.reference,
      ].join("    "),
    ),
  ];
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
  ];
  const kids = [];
  while (lines.length) {
    const stream =
      "BT /F1 10 Tf 38 790 Td 14 TL\n" +
      lines
        .splice(0, 50)
        .map(
          (x) =>
            "(" +
            String(x)
              .replace(/[^ -~]/g, "?")
              .replace(/[()\\]/g, "\\$&")
              .slice(0, 95) +
            ") Tj T*",
        )
        .join("\n") +
      "\nET\n";
    kids.push(objects.length + 1 + " 0 R");
    objects.push(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents " +
        (objects.length + 2) +
        " 0 R >>",
      "<< /Length " + stream.length + " >>\nstream\n" + stream + "endstream",
    );
  }
  objects[1] =
    "<< /Type /Pages /Count " +
    kids.length +
    " /Kids [" +
    kids.join(" ") +
    "] >>";
  let out = "%PDF-1.4\n",
    xref = "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  objects.forEach((o, i) => {
    xref += String(out.length).padStart(10, "0") + " 00000 n \n";
    out += i + 1 + " 0 obj\n" + o + "\nendobj\n";
  });
  return Buffer.from(
    out +
      xref +
      "trailer\n<< /Root 1 0 R /Size " +
      (objects.length + 1) +
      " >>\nstartxref\n" +
      out.length +
      "\n%%EOF\n",
  );
}

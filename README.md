# EPR Verify

<table style="width:100%;border-collapse:separate;border-spacing:12px;color:#e6edf3;">
  <tr>
    <td width="66%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h1>EPR Verify</h1>
      <p>Open an EPR certificate QR link. See what the available records support—and what they do not.</p>
      <p><a href="https://epr-verify.vercel.app/check"><strong>Live Demo →</strong></a></p>
    </td>
    <td width="33%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h2 style="font-size:2.25rem;margin:0;color:#d29922;">3 outcomes</h2>
      <p><strong>VERIFIED · FLAGGED · UNAVAILABLE</strong></p>
      <p>A missing record is not a green check. An unavailable source is not proof of fraud.</p>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3><span style="color:#3fb950;">●</span> Verified</h3>
      <p>Available records satisfy the configured required checks. This is not proof that physical recycling took place.</p>
    </td>
    <td width="33%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3><span style="color:#f85149;">●</span> Flagged</h3>
      <p>A mismatch or anomaly needs review. The result gives a reason and the evidence available to the deployment.</p>
    </td>
    <td width="33%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3><span style="color:#d29922;">●</span> Unavailable</h3>
      <p>Required evidence or a data source could not be reached. This does not mean the certificate is fake.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3>Who uses this</h3>
      <p>
        Companies → review records and certificate status<br>
        Regulators → prioritize cases for follow-up<br>
        Compliance teams → inspect verification rationale<br>
        Consumers → open a linked certificate result
      </p>
    </td>
    <td width="50%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3>The EPR Verify Seal</h3>
      <pre style="padding:12px;border-radius:8px;background:#0d1117;border:1px solid #30363d;color:#e6edf3;">+-------------------------+
| EPR VERIFY - DEMO ONLY  |
| ID: EXAMPLE-001         |
| RESULT: VERIFIED*       |
+-------------------------+</pre>
      <p><small>*Illustrative only. Not an official CPCB mark or proof of recycling.</small></p>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3>13 checks · two gates</h3>
      <p>Six basic validity checks followed by seven advanced checks. Advanced results depend on the evidence available.</p>
    </td>
    <td width="33%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3>Hash-chained audit log</h3>
      <p>Audit entries are linked by cryptographic hashes to make changes detectable.</p>
    </td>
    <td width="33%" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3>Screening, not certification</h3>
      <p>EPR Verify supports review. It is not a regulator's endorsement, legal opinion, or court-admissibility claim.</p>
    </td>
  </tr>
  <tr>
    <td colspan="3" valign="top" style="padding:16px;border-radius:12px;background:#161b22;border:1px solid #30363d;color:#e6edf3;">
      <h3>Honest Status</h3>
      <p>GSTIN provider integration has been tested live. The public demo uses sample certificate records; a live CPCB certificate registry integration is not connected.</p>
      <p>Results reflect the records available to the deployment. EPR Verify does not independently witness recycling.</p>
    </td>
  </tr>
</table>

Dark, minimal, and purpose-built.<br>
One input. Thirteen checks. One verdict.<br>
No clutter.

## Quick Start

```bash
git clone https://github.com/Skarthikak/epr-verify.git
cd epr-verify
npm install
cp .env.example .env.local
npx supabase start
npx supabase migration up
npm run dev
```

The public demo uses illustrative records. Do not treat demo IDs or results as
official certificate records.

## License

[MIT](LICENSE)

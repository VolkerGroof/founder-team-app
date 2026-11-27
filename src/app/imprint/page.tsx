import type { Metadata } from "next";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Imprint · Groof Founder Team App" };

export default function ImprintPage() {
  return (
    <LegalPage title="Imprint · Impressum">
      <p className="font-semibold">Angaben gemäß § 5 TMG</p>

      <div>
        <p>groof.io wird betrieben von</p>
        <p>
          Dr. Volker Siems
          <br />
          Wühlischstr. 12
          <br />
          10245 Berlin
        </p>
      </div>

      <div>
        <h3>Geschäftsführer</h3>
        <p>Dr. Volker Siems</p>
      </div>

      <div>
        <h3>Kontakt</h3>
        <p>
          <a href="mailto:volker@groof.io" className="text-brand hover:underline">
            volker@groof.io
          </a>
          <br />
          Tel: +49 163 3375025
        </p>
      </div>
    </LegalPage>
  );
}

import { LegalPage } from "@/components/LegalPage";

export default function TermsPage() {
  return (
    <LegalPage
      titleKey="termsTitle"
      sections={[
        ["terms1Title", "terms1"],
        ["terms2Title", "terms2"],
        ["terms3Title", "terms3"],
      ]}
    />
  );
}

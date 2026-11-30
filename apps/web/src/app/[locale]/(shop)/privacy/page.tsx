import { LegalPage } from "@/components/LegalPage";

export default function PrivacyPage() {
  return (
    <LegalPage
      titleKey="privacyTitle"
      sections={[
        ["privacy1Title", "privacy1"],
        ["privacy2Title", "privacy2"],
        ["privacy3Title", "privacy3"],
      ]}
    />
  );
}

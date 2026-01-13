import { useParams } from "react-router-dom";
import CaseSheetForm from "./CaseSheetForm";

export default function CaseSheetPage() {
  const { patientId } = useParams();

  return (
    <CaseSheetForm
      patientId={patientId}
    />
  );
}

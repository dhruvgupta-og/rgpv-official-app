import { WebUnitNotes } from "@/components/web/WebUnitNotes";
import { SubjectFromLink } from "@/components/web/subject-data";

export default function Page() {
  return <SubjectFromLink>{(subject, branch) => <WebUnitNotes subject={subject} branch={branch} />}</SubjectFromLink>;
}

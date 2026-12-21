import { WebImportantQuestions } from "@/components/web/WebImportantQuestions";
import { SubjectFromLink } from "@/components/web/subject-data";

export default function Page() {
  return <SubjectFromLink>{(subject, branch) => <WebImportantQuestions subject={subject} branch={branch} />}</SubjectFromLink>;
}

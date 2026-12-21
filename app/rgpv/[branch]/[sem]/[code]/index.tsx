import { WebSubject } from "@/components/web/WebSubject";
import { SubjectFromLink } from "@/components/web/subject-data";

export default function Page() {
  return <SubjectFromLink>{(subject, branch) => <WebSubject subject={subject} branch={branch} />}</SubjectFromLink>;
}

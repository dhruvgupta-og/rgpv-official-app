import { WebMidSem } from "@/components/web/WebMidSem";
import { SubjectFromLink } from "@/components/web/subject-data";

export default function Page() {
  return <SubjectFromLink>{(subject, branch) => <WebMidSem subject={subject} branch={branch} />}</SubjectFromLink>;
}

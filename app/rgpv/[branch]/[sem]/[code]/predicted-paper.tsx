import { WebPredictedPaper } from "@/components/web/WebPredictedPaper";
import { SubjectFromLink } from "@/components/web/subject-data";

export default function Page() {
  return <SubjectFromLink>{(subject, branch) => <WebPredictedPaper subject={subject} branch={branch} />}</SubjectFromLink>;
}

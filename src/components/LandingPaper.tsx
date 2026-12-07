import { resumeTemplateRegistry } from './resume/templateRegistry'
import { sampleResume } from '../lib/sampleResume'
import type { ResumeData } from '../types/resume'

export default function LandingPaper({ data = sampleResume }: { data?: ResumeData }) {
  const { Preview } = resumeTemplateRegistry[data.design.template]
  return <Preview data={data} />
}

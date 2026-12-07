import type { ResumeData } from '../types/resume'

export const sampleResume: ResumeData = {
  personalInfo: { fullName: 'Alex Morgan', jobTitle: 'Product Designer', location: 'Lagos, Nigeria', email: 'alex@example.com', phone: '', website: '' },
  summary: 'Product designer turning complex problems into clear, considerate digital experiences.',
  experience: [{ id: 'northstar', company: 'Northstar Studio', role: 'Senior Product Designer', startDate: '2022', endDate: '', current: true, description: 'Led the design of tools for independent creative teams.' }],
  education: [{ id: 'school', school: 'School of Design', degree: 'BA, Visual Communication', startDate: '2015', endDate: '2019' }],
  skills: ['Design systems', 'Prototyping', 'Research'],
  design: { template: 'Ditgar', accentColor: '#466631', typeface: 'sans' },
}

export const templateSample: ResumeData = {
  ...sampleResume,
  personalInfo: { ...sampleResume.personalInfo, phone: '+234 800 000 0100', website: 'portfolio.example' },
  summary: 'Product designer building clearer tools for creative teams. Experienced in design systems, onboarding, and accessible interaction design.',
  experience: [
    { ...sampleResume.experience[0], description: 'Led the design of a workspace used by four product teams. Built reusable components and introduced regular accessibility reviews.' },
    { id: 'meridian', company: 'Studio Meridian', role: 'Product Designer', startDate: '2019', endDate: '2022', current: false, description: 'Designed onboarding flows and validated them with usability testing. Documented interaction patterns for engineering handoff.' },
  ],
  education: [
    sampleResume.education[0],
    { id: 'certificate', school: 'Design Practice Institute', degree: 'Certificate, Interaction Design', startDate: '2020', endDate: '2021' },
  ],
  skills: ['Design systems', 'Prototyping', 'User research', 'Accessibility', 'Workshop facilitation', 'Interaction design', 'Figma', 'Design documentation'],
}

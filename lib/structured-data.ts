export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "TW iSupport",
    alternateName: "失智照顧幫幫我",
    description: "WHO 認可的失智症照顧者線上學習與支持系統，由台北醫學大學在地化",
    url: process.env.NEXTAUTH_URL,
    founder: [
      { "@type": "Organization", name: "台北醫學大學" },
      { "@type": "Organization", name: "Flinders University" },
    ],
  };
}

export function courseJsonLd(module: {
  id: number;
  title: string | null;
  description: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: module.title,
    description: module.description,
    provider: {
      "@type": "Organization",
      name: "台北醫學大學 iSupport",
    },
    inLanguage: "zh-TW",
    educationalLevel: "Beginner",
    url: `${process.env.NEXTAUTH_URL}/modules/${module.id}`,
  };
}

export function learningResourceJsonLd(lesson: {
  id: number;
  title: string | null;
  description: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: lesson.title,
    description: lesson.description,
    inLanguage: "zh-TW",
    learningResourceType: "Audio",
    url: `${process.env.NEXTAUTH_URL}/lessons/${lesson.id}`,
  };
}

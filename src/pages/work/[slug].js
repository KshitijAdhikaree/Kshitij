import ReferenceDetail from "@/components/ReferenceDetail";
import { getWorkBySlug, work } from "@/data/work";

export async function getStaticPaths() {
  return {
    paths: work
      .filter((item) => item.status === "published")
      .map((item) => ({ params: { slug: item.slug } })),
    fallback: false,
  };
}
export async function getStaticProps({ params }) {
  return { props: { item: getWorkBySlug(params.slug) } };
}

export default function CaseStudy({ item }) {
  return <ReferenceDetail item={item} />;
}

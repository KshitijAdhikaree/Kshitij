import Head from "next/head";
import LostAstronaut from "@/components/LostAstronaut";

export default function LostInSpace() {
  return (
    <>
      <Head>
        <title>Lost in Space | Kshitij Adhikaree</title>
        <meta name="description" content="Fly through the solar system, explore moons and black holes, and take photos in this interactive 3D space game." />
      </Head>
      <main className="lost-page"><LostAstronaut /></main>
    </>
  );
}

LostInSpace.fullScreenGame = true;

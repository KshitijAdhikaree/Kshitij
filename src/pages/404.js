import Head from "next/head";
import LostAstronaut from "@/components/LostAstronaut";

export default function NotFound() {
  return <><Head><title>Lost in space | Page not found</title></Head><main className="lost-page"><LostAstronaut /></main></>;
}

NotFound.fullScreenGame = true;

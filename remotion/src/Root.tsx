import React from "react";
import { Composition } from "remotion";
import { BaychimoShort, BAYCHIMO_FRAMES } from "./videos/baychimo/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="BaychimoShort" component={BaychimoShort} durationInFrames={BAYCHIMO_FRAMES} fps={30} width={1080} height={1920} />
  </>
);

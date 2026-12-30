import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

const outputDirectory = resolve("apps/web/public/demo");
await mkdir(outputDirectory, { recursive: true });

const background = `
  <defs>
    <linearGradient id="wall" x2="0" y2="1">
      <stop stop-color="#e8dfd2"/>
      <stop offset="1" stop-color="#d8cbbb"/>
    </linearGradient>
    <linearGradient id="stone" x2="0" y2="1">
      <stop stop-color="#f6f2ec"/>
      <stop offset="1" stop-color="#d8d0c5"/>
    </linearGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="180%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
  </defs>
  <rect width="1024" height="768" fill="url(#wall)"/>
  <path d="M0 560 C250 520 720 590 1024 535 V768 H0Z" fill="#d0c4b5"/>
  <ellipse cx="512" cy="605" rx="300" ry="32" fill="#84796c" opacity=".24" filter="url(#shadow)"/>
  <rect x="160" y="565" width="704" height="155" rx="5" fill="url(#stone)"/>
  <path d="M160 580 H864" stroke="#fff" stroke-opacity=".55" stroke-width="3"/>
`;

const assets = [
  {
    name: "shoulder-bag.png",
    product: `
      <path d="M366 370 C366 222 410 162 512 162 C614 162 658 222 658 370"
        fill="none" stroke="#38251d" stroke-width="30" stroke-linecap="round"/>
      <path d="M320 333 Q330 311 356 311 H668 Q694 311 704 333 L735 548 Q740 578 709 583 H315 Q284 578 289 548Z"
        fill="#573a2d" stroke="#39271f" stroke-width="8"/>
      <path d="M321 358 Q512 386 703 358 L728 538 Q731 558 705 561 H319 Q293 558 296 538Z"
        fill="#624335" stroke="#a17b5e" stroke-width="5"/>
      <path d="M343 386 Q512 410 681 386" fill="none" stroke="#b39472" stroke-width="4" opacity=".8"/>
      <path d="M481 390 H543 L554 435 Q512 450 470 435Z" fill="#bd9862" stroke="#76583a" stroke-width="5"/>
      <circle cx="512" cy="416" r="9" fill="#e4c58f"/>
      <path d="M335 455 V535 M689 455 V535" stroke="#b58f6b" stroke-width="3" opacity=".8"/>
    `,
  },
  {
    name: "black-loafers.png",
    product: `
      <g transform="rotate(-9 470 430)">
        <path d="M250 438 Q305 400 375 400 L450 430 Q506 454 596 457 Q637 460 648 493 L642 523 Q633 544 594 545 H270 Q228 541 225 512 Q222 478 250 438Z"
          fill="#262624" stroke="#151514" stroke-width="8"/>
        <path d="M227 511 Q385 526 642 505 L638 530 Q624 549 590 550 H267 Q235 546 227 528Z"
          fill="#e8e0d4" stroke="#34312d" stroke-width="7"/>
        <path d="M324 422 Q362 407 398 416 L433 435 Q383 444 332 438Z" fill="#393936"/>
        <path d="M349 420 L397 430 M341 427 L388 437" stroke="#b7a88f" stroke-width="5" stroke-linecap="round"/>
      </g>
      <g transform="rotate(8 610 390) scale(.82)">
        <path d="M455 360 Q508 326 565 330 L630 361 Q680 388 752 398 Q795 403 803 435 L795 465 Q783 482 750 482 H476 Q434 477 432 450 Q429 415 455 360Z"
          fill="#181817" stroke="#10100f" stroke-width="8"/>
        <path d="M434 447 Q601 463 798 440 L793 467 Q782 486 747 487 H474 Q442 482 434 465Z"
          fill="#e8e0d4" stroke="#34312d" stroke-width="7"/>
        <path d="M525 366 Q564 350 598 358 L633 377 Q584 385 533 379Z" fill="#30302e"/>
        <path d="M551 363 L599 373 M544 371 L590 380" stroke="#b7a88f" stroke-width="5" stroke-linecap="round"/>
      </g>
    `,
  },
  {
    name: "patterned-scarf.png",
    product: `
      <path d="M283 314 L650 275 L746 481 L372 527Z" fill="#a56048" stroke="#734737" stroke-width="8"/>
      <path d="M311 333 L643 298 L711 466 L386 505Z" fill="#d6c8a9"/>
      <path d="M343 352 L616 324 L679 462 L400 493Z" fill="#75806b"/>
      <path d="M365 367 L593 343 L648 457 L414 481Z" fill="#e0d3b8"/>
      <path d="M395 380 L566 362 L615 451 L427 470Z" fill="#a75e48"/>
      <path d="M417 395 L542 382 L582 445 L440 460Z" fill="#69765f"/>
      <path d="M307 400 L680 360 M328 448 L704 408 M367 483 L720 443"
        fill="none" stroke="#f0e4cc" stroke-width="7" opacity=".9"/>
      <path d="M374 307 L738 269 L832 466 L461 513Z" fill="none" stroke="#f2e8d6" stroke-width="5" opacity=".8"/>
      <path d="M458 508 L484 550 M479 505 L505 547 M500 502 L526 544 M521 499 L547 541"
        stroke="#a56048" stroke-width="5" stroke-linecap="round"/>
    `,
  },
];

for (const asset of assets) {
  const svg = Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1024" height="768" viewBox="0 0 1024 768">
      ${background}
      ${asset.product}
    </svg>
  `);
  const outputPath = resolve(outputDirectory, asset.name);
  await sharp(svg).png().toFile(outputPath);
}

console.log(`Generated ${assets.length} synthetic demo illustrations in ${outputDirectory}.`);

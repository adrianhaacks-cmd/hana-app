// Das Beispielbild für den ersten Kontakt: zwei gezeichnete Freunde im Fotoautomaten. Keine echten Personen.
window.DEMO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 960" width="720" height="960">
<defs>
<linearGradient id="c" x1="0" x2="1"><stop offset="0" stop-color="#1c7f8c"/><stop offset=".45" stop-color="#36a9b0"/><stop offset="1" stop-color="#145f6e"/></linearGradient>
<linearGradient id="k1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd2b0"/><stop offset="1" stop-color="#f0a37c"/></linearGradient>
<linearGradient id="k2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a5643f"/><stop offset="1" stop-color="#7a4128"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a59"/><stop offset="1" stop-color="#c81e4a"/></linearGradient>
<radialGradient id="f" cx=".45" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="b1"><path d="M-20 960C-20 800 70 742 190 726L330 726C420 742 470 830 470 960Z"/></clipPath>
<clipPath id="b2"><path d="M330 960C330 800 390 716 470 704L590 704C700 722 760 800 760 960Z"/></clipPath>
</defs>
<rect width="720" height="960" fill="#1b7886"/>
${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<path d="M${i * 96 - 20} 0C${i * 96 + 10} 300 ${i * 96 - 34} 620 ${i * 96 - 12} 960H${i * 96 + 78}C${i * 96 + 58} 620 ${i * 96 + 98} 300 ${i * 96 + 74} 0Z" fill="url(#c)"/>`).join("")}
<rect width="720" height="64" fill="#0e4653"/><path d="M0 64H720V82H0Z" fill="#0a3440" opacity=".5"/>

<!-- rechts: Locken, gestreiftes Shirt -->
<g>
<path d="M330 960C330 800 390 716 470 704L590 704C700 722 760 800 760 960Z" fill="#fff4e2"/>
<g clip-path="url(#b2)">${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M300 ${742 + i * 44}Q540 ${706 + i * 44} 780 ${746 + i * 44}V${766 + i * 44}Q540 ${726 + i * 44} 300 ${762 + i * 44}Z" fill="#1f3fae"/>`).join("")}<path d="M640 700H770V960H680Z" fill="#2a0a20" opacity=".22"/></g>
<path d="M480 620H584V712C584 752 480 752 480 712Z" fill="#7a4128"/><path d="M480 660Q532 720 584 660V690Q532 740 480 690Z" fill="#4e2415" opacity=".55"/>
${[[452, 330, 62], [500, 278, 66], [562, 262, 66], [618, 300, 62], [646, 362, 56], [650, 430, 48], [434, 398, 46], [640, 486, 38], [430, 456, 34]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#24100f"/>`).join("")}
<circle cx="636" cy="506" r="25" fill="#7a4128"/>
<path d="M432 420C432 320 480 300 538 300C600 300 640 336 640 424C640 540 600 650 538 652C474 652 432 540 432 420Z" fill="url(#k2)"/>
<path d="M600 330C650 380 640 520 600 600C584 632 562 652 538 652C600 590 616 440 600 330Z" fill="#4e2415" opacity=".32"/>
${[[470, 316, 34], [520, 296, 36], [576, 304, 36], [618, 340, 30]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#24100f"/><path d="M${x - r * 0.5} ${y - r * 0.2}Q${x - r * 0.1} ${y - r * 0.75} ${x + r * 0.45} ${y - r * 0.4}" stroke="#5c3028" stroke-width="5" fill="none" stroke-linecap="round"/>`).join("")}
<path d="M462 424Q484 402 508 420M566 420Q590 402 612 424" stroke="#24100f" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M466 462Q486 438 508 462M568 462Q590 438 610 462" stroke="#24100f" stroke-width="9" fill="none" stroke-linecap="round"/>
<path d="M534 462Q524 500 520 514Q534 526 552 516" stroke="#4e2415" stroke-width="7" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M480 540Q538 566 600 536Q592 616 538 616Q488 614 480 540Z" fill="#4a0d1c"/><path d="M486 545Q538 568 595 542L590 562Q538 584 490 562Z" fill="#fff"/><path d="M506 596Q538 574 572 594Q556 614 538 614Q520 614 506 596Z" fill="#ff7a86"/>
<ellipse cx="456" cy="516" rx="20" ry="13" fill="#e0603f" opacity=".45"/><ellipse cx="616" cy="512" rx="18" ry="13" fill="#e0603f" opacity=".45"/>
</g>

<!-- links: Bob, Sonnenbrille, Kussmund -->
<g>
<path d="M88 420C70 230 170 186 248 190C350 194 408 270 392 430C386 520 402 590 380 640H110C78 590 98 500 88 420Z" fill="#c2185b"/>
<path d="M-20 960C-20 800 70 742 190 726L330 726C420 742 470 830 470 960Z" fill="url(#g)"/>
<g clip-path="url(#b1)"><path d="M330 720C440 760 480 860 470 960H380C400 860 380 780 300 726Z" fill="#7d0f33" opacity=".45"/><path d="M190 726L262 800L330 726L352 744L268 850L166 742Z" fill="#ff9c7d"/></g>
<path d="M206 640H306V722C306 768 206 768 206 722Z" fill="#f0a37c"/><path d="M206 676Q256 736 306 676V706Q256 758 206 706Z" fill="#b95a45" opacity=".55"/>
<path d="M144 420C144 326 190 288 254 288C320 288 364 330 364 424C364 550 320 670 254 670C190 670 144 552 144 420Z" fill="url(#k1)"/>
<path d="M328 330C374 390 360 540 322 610C304 648 280 670 254 670C312 600 340 460 328 330Z" fill="#c4604a" opacity=".32"/>
<path d="M130 440C116 270 190 226 256 228C340 230 388 280 376 440C360 392 352 372 330 352C268 372 190 366 160 356C146 380 136 404 130 440Z" fill="#d81b60"/>
<path d="M168 300Q220 252 300 262" stroke="#ff77a8" stroke-width="12" fill="none" stroke-linecap="round"/>
<path d="M136 430H374" stroke="#2a0a20" stroke-width="10"/>
<path d="M148 424H246Q252 500 200 502Q148 500 148 424Z" fill="#2a0a20"/><path d="M264 424H364Q364 500 312 502Q258 500 264 424Z" fill="#2a0a20"/>
<path d="M164 436H200L178 480Q164 466 164 436Z" fill="#fff" opacity=".35"/><path d="M280 436H314L292 480Q278 466 280 436Z" fill="#fff" opacity=".35"/>
<path d="M254 500Q244 530 240 542Q252 552 268 544" stroke="#b95a45" stroke-width="7" fill="none" stroke-linecap="round"/>
<path d="M226 588Q242 572 256 582Q270 572 288 588Q276 616 256 616Q236 616 226 588Z" fill="#c81e4a"/><path d="M228 590Q256 598 286 590" stroke="#7d0f33" stroke-width="5" fill="none"/>
<ellipse cx="180" cy="548" rx="24" ry="15" fill="#ff6f61" opacity=".4"/><ellipse cx="330" cy="548" rx="20" ry="15" fill="#ff6f61" opacity=".4"/>
<circle cx="134" cy="560" r="17" fill="none" stroke="#ffe1a8" stroke-width="7"/>
<!-- Peace-Hand -->
<path d="M70 960C56 860 64 800 84 772L74 650C72 628 100 624 106 646L122 740L140 640C146 618 174 624 170 648L160 764C190 790 190 850 178 960Z" fill="#f6b48c"/>
<path d="M86 790Q120 768 160 786M100 826Q124 806 158 822" stroke="#b95a45" stroke-width="6" fill="none" stroke-linecap="round" opacity=".7"/>
</g>
<rect width="720" height="960" fill="url(#f)"/>
</svg>`;

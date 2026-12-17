import { ImageResponse } from "next/og";
import { coverLabels } from "@/lib/travel-covers";

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(coverLabels).map(slug => ({slug}));
}

const palettes = [
  ["#77cdd1","#ffde97","#328e93","#156373","#07344b"],
  ["#ff9969","#ffe0ac","#be6550","#863e51","#332745"],
  ["#98c3ef","#f9e7c5","#6d91bc","#365b84","#142f4e"],
  ["#e7ad80","#ffeeae","#488989","#1b6262","#0d3439"],
];

export function GET(_request:Request, {params}:{params:{slug:string}}) {
  const index = Object.keys(coverLabels).indexOf(params.slug);
  if (index < 0) return new Response(null,{status:404});
  const label = coverLabels[params.slug];
  const [sky, light, far, middle, ink] = palettes[index % palettes.length];
  const mountain = /Swiss|Andorra|Tara|Balkans|Japan/.test(label);
  const x = 750 + (index * 71) % 285;
  const peak = 800 + (index * 47) % 210;
  return new ImageResponse(
    <div style={{display:"flex",position:"relative",width:1200,height:630,color:ink,
        backgroundImage:`linear-gradient(180deg, ${sky}, ${light})`}}>
      <svg width="1200" height="630" viewBox="0 0 1200 630" style={{position:"absolute",top:0,left:0}}>
        <circle cx={x} cy="225" r="126" fill="#fff2bc"/>
        <path fill={far} d={`M0 430 Q190 320 405 398 L650 305 L718 332 L${peak} ${mountain?128:255} L1100 357 L1200 246 V630 H0Z`}/>
        {mountain && <path fill="#fff7dc" d={`M${peak} 128 L${peak+52} ${128+52*229/(1100-peak)} L${peak+12} 166 L${peak} 190 L${peak-14} 168 L${peak-42} ${128+42*204/(peak-718)}Z`}/>}
        <path fill={middle} d="M0 326 Q220 344 410 425 Q655 470 880 382 Q975 339 1200 320 V630 H0Z"/>
        <path fill={light} d="M0 443 H1200 V630 H0Z"/>
        <path fill={far} d="M0 455 H1200 V630 H0Z"/>
        <path fill={light} d={`M${x-84} 466 h168 l-105 9 h55 l-95 8 h152 l-260 11 106-15 h-52Z`}/>
        <path fill={ink} d="M0 418 Q180 405 360 501 L580 548 L435 569 L680 630 H0Z M1200 375 L1065 437 L1102 455 L961 473 L1092 490 L1200 482Z"/>
        <path fill={middle} d="M1200 535 L792 576 L951 584 L560 630 H1200Z"/>
        <path fill={ink} d="M1200 557 L962 579 L1007 595 L785 630 H1200Z M646 502 h99 l-19 14 h-65Z"/>
        <path fill="#fff7dc" d="M691 414 V496 H648Z M697 436 V496 H734Z"/>
        <path stroke={ink} strokeWidth="4" fill="none" d="M672 114 q16 -3 25 9 q6 -14 22 -16 M719 87 q11 -3 18 6 q5 -10 17 -12"/>
      </svg>
      <div style={{display:"flex",position:"absolute",top:85,left:76,fontSize:25,letterSpacing:7}}>GENE TRAVEL</div>
      <div style={{display:"flex",position:"absolute",left:72,top:143,width:620,fontSize:label.length>13?69:89,lineHeight:1.07,letterSpacing:-3}}>{label}</div>
    </div>, {width:1200,height:630});
}

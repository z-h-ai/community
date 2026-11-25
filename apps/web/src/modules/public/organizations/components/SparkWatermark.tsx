// GAP-43 花火组织页水印：内联 huahuo-site assets/spark-light.svg（与原型同源同形）。
// 口径 docs/design-system/rules/huahuo-derived-v1.md「.spark-bg」：绝对定位右上、
// 440px 桌面 / 220px 移动、opacity≈0.18；纯装饰层，不改业务逻辑。
// 不新增 public/ 资产（T-ORG-FIX-01 FILE_WHITELIST 边界），以内联 SVG 承载。
type Vec2 = { x: number; y: number };

const SPARK_RAY_GEOMETRY: Array<{
	d: string;
	color: string;
	from: Vec2;
	to: Vec2;
}> = [
	{
		d: "M257.2,198.0 L266.5,46.0 L245.5,46.0 L254.8,198.0Z",
		color: "#B45238",
		from: { x: 256.0, y: 198.0 },
		to: { x: 256.0, y: 46.0 },
	},
	{
		d: "M287.8,207.4 L340.4,135.4 L327.3,127.2 L285.7,206.2Z",
		color: "#D16F50",
		from: { x: 286.7, y: 206.8 },
		to: { x: 333.9, y: 131.3 },
	},
	{
		d: "M305.8,226.3 L421.1,163.6 L411.4,148.1 L304.6,224.2Z",
		color: "#DF8664",
		from: { x: 305.2, y: 225.3 },
		to: { x: 416.3, y: 155.8 },
	},
	{
		d: "M314.0,258.2 L390.3,265.4 L390.5,251.3 L314.0,255.8Z",
		color: "#E69974",
		from: { x: 314.0, y: 257.0 },
		to: { x: 390.4, y: 258.3 },
	},
	{
		d: "M305.6,286.0 L425.7,365.3 L435.5,348.3 L306.8,284.0Z",
		color: "#F2BC92",
		from: { x: 306.2, y: 285.0 },
		to: { x: 430.6, y: 356.8 },
	},
	{
		d: "M284.8,306.3 L329.4,393.2 L342.7,385.2 L286.9,305.1Z",
		color: "#EDAD85",
		from: { x: 285.9, y: 305.7 },
		to: { x: 336.0, y: 389.2 },
	},
	{
		d: "M254.8,314.0 L246.9,440.8 L265.1,440.8 L257.2,314.0Z",
		color: "#EAA57F",
		from: { x: 256.0, y: 314.0 },
		to: { x: 256.0, y: 440.8 },
	},
	{
		d: "M224.2,304.6 L176.6,369.8 L188.5,377.3 L226.3,305.8Z",
		color: "#DD8260",
		from: { x: 225.3, y: 305.2 },
		to: { x: 182.6, y: 373.5 },
	},
	{
		d: "M205.2,284.0 L68.9,351.9 L79.4,370.1 L206.4,286.0Z",
		color: "#CB694C",
		from: { x: 205.8, y: 285.0 },
		to: { x: 74.1, y: 361.0 },
	},
	{
		d: "M198.0,256.8 L104.6,253.6 L105.2,269.0 L198.1,259.2Z",
		color: "#BF5D42",
		from: { x: 198.0, y: 258.0 },
		to: { x: 104.9, y: 261.3 },
	},
	{
		d: "M206.9,225.1 L95.1,148.7 L85.7,164.3 L205.7,227.2Z",
		color: "#AA4830",
		from: { x: 206.3, y: 226.1 },
		to: { x: 90.4, y: 156.5 },
	},
	{
		d: "M228.0,205.2 L197.0,139.7 L184.8,146.8 L226.0,206.4Z",
		color: "#B9573D",
		from: { x: 227.0, y: 205.8 },
		to: { x: 190.9, y: 143.2 },
	},
];

const SPARK_DOTS: Array<{
	cx: number;
	cy: number;
	r: number;
	fill: string;
}> = [
	{ cx: 299.5, cy: 93.7, r: 6, fill: "#C46246" },
	{ cx: 373.6, cy: 224.5, r: 5, fill: "#E18D69" },
	{ cx: 430.4, cy: 302.7, r: 7, fill: "#EDAF86" },
	{ cx: 289.7, cy: 381.8, r: 5, fill: "#E89F79" },
	{ cx: 210.3, cy: 426.4, r: 6, fill: "#E59672" },
	{ cx: 142.4, cy: 286.4, r: 5, fill: "#CA684B" },
	{ cx: 89.7, cy: 211.4, r: 7, fill: "#B45238" },
	{ cx: 223.4, cy: 134.3, r: 5, fill: "#BE5C41" },
];

export function SparkWatermark({ className }: { className?: string }) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			focusable="false"
			height="422"
			viewBox="59.5 31.5 385.0 422.0"
			width="385"
			xmlns="http://www.w3.org/2000/svg"
		>
			<defs>
				{SPARK_RAY_GEOMETRY.map((ray, index) => {
					// 与原 SVG 同形渐变（sg0–sg11），id 加前缀避免同页 id 冲突
					const id = `hh-spark-sg${index}`;
					return (
						<linearGradient
							gradientUnits="userSpaceOnUse"
							id={id}
							key={id}
							x1={ray.from.x}
							x2={ray.to.x}
							y1={ray.from.y}
							y2={ray.to.y}
						>
							<stop
								offset="0"
								stopColor={ray.color}
								stopOpacity="0"
							/>
							<stop
								offset="0.55"
								stopColor={ray.color}
								stopOpacity="0.55"
							/>
							<stop offset="1" stopColor={ray.color} />
						</linearGradient>
					);
				})}
			</defs>
			{SPARK_RAY_GEOMETRY.map((ray, index) => (
				<path
					d={ray.d}
					fill={`url(#hh-spark-sg${index})`}
					key={ray.d}
				/>
			))}
			{SPARK_DOTS.map((dot) => (
				<circle
					cx={dot.cx}
					cy={dot.cy}
					fill={dot.fill}
					key={`${dot.cx}-${dot.cy}`}
					opacity="0.7"
					r={dot.r}
				/>
			))}
			{/* 中心墨色火花（原型同 path） */}
			<path
				d="M256.0,216.0 Q262.0,250.0 296.0,256.0 Q262.0,262.0 256.0,296.0 Q250.0,262.0 216.0,256.0 Q250.0,250.0 256.0,216.0Z"
				fill="#141413"
			/>
		</svg>
	);
}

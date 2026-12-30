import "./auth-scene.css";

const Landscape = () => (
	<svg
		aria-hidden="true"
		className="auth-landscape"
		preserveAspectRatio="none"
		viewBox="0 0 720 560"
	>
		<defs>
			<path
				d="M0 0q-4 29-19 49l10-3-17 29 12-5-18 31 28-4v15h8V97l28 4-18-31 12 5L9 46l10 3Q4 29 0 0Z"
				id="auth-pine"
			/>
		</defs>
		<g fill="var(--cloud)">
			<path
				className="auth-cloud"
				d="M-50 171h232q-9-21-44-19c-3-22-25-32-50-24-17-48-93-51-97 10q-31-2-41 33Z"
			/>
			<path
				className="auth-cloud"
				d="M496 232h249v-40q-20-8-48 1c-6-45-79-49-90-1q-39-10-50 23-48-6-61 17Z"
			/>
			<path
				d="M45 218h112m447 38h65M46 241h53m88-128h39"
				fill="none"
				stroke="var(--cloud)"
				strokeLinecap="round"
				strokeWidth="6"
			/>
		</g>
		<path
			d="M0 305 89 255q13-7 27 2l56 33 73-36q18-9 37 2l108 55 156-48q17-5 34 5l47 24 93-37v305H0Z"
			fill="var(--far)"
		/>
		<path
			d="M0 254c104 20 132 94 254 88 218-10 211 112 466-38v256H0Z"
			fill="var(--ridge)"
		/>
		<g fill="var(--near)">
			<path d="M0 364q130 100 327 18c168-71 206-16 393-115v293H0Z" />
			<use href="#auth-pine" transform="translate(644 235) scale(.73)" />
			<use href="#auth-pine" transform="translate(675 210) scale(.85)" />
			<use href="#auth-pine" transform="translate(616 274) scale(.45)" />
			<use href="#auth-pine" transform="translate(97 346) scale(.73)" />
			<use href="#auth-pine" transform="translate(122 353) scale(.56)" />
		</g>
		<g fill="var(--grove)">
			<path d="M0 321c188 78 209 161 401 154 132-5 188-72 319-84v169H0Z" />
			<use href="#auth-pine" transform="translate(18 172) scale(1.7)" />
			<use href="#auth-pine" transform="translate(62 252) scale(1.1)" />
			<use href="#auth-pine" transform="translate(148 339) scale(.8)" />
			<use href="#auth-pine" transform="translate(673 290) scale(1.15)" />
			<use href="#auth-pine" transform="translate(704 254) scale(1.4)" />
			<use href="#auth-pine" transform="translate(601 352) scale(.8)" />
		</g>
		<path d="M0 448C285 591 489 468 720 418v142H0Z" fill="var(--ground)" />
	</svg>
);

const Mascot = () => (
	<g>
		<rect fill="url(#auth-mascot)" height="207" rx="56" width="220" />
		<path
			d="M9 87V57Q9 10 55 10h59"
			fill="none"
			opacity=".45"
			stroke="#ecffe1"
			strokeLinecap="round"
			strokeWidth="6"
		/>
		<g className="mascot-face">
			<g fill="#389466">
				<ellipse cx="47" cy="118" rx="19" ry="10" />
				<ellipse cx="173" cy="118" rx="19" ry="10" />
			</g>
			<g
				fill="none"
				stroke="var(--forest-ink)"
				strokeLinecap="round"
				strokeWidth="7"
			>
				<path d="M98 111q12 16 24 0" />
				<path className="mascot-closed" d="M54 94q13 10 26 0m60 0q13 10 26 0" />
			</g>
			<g className="mascot-eyes">
				<g fill="var(--forest-ink)">
					<rect height="34" rx="11" width="22" x="56" y="74" />
					<rect height="34" rx="11" width="22" x="142" y="74" />
				</g>
				<g fill="white">
					<circle cx="63" cy="83" r="3.8" />
					<circle cx="149" cy="83" r="3.8" />
				</g>
			</g>
		</g>
	</g>
);

const Desk = () => (
	<g>
		<ellipse
			cx="351"
			cy="468"
			fill="var(--forest-ink)"
			opacity=".28"
			rx="289"
			ry="19"
		/>
		<g transform="translate(232 134)">
			<g className="mascot-working">
				<Mascot />
			</g>
		</g>
		<g transform="translate(109 383)">
			<g fill="none" strokeLinecap="round">
				<path
					className="auth-steam"
					d="M24-13c-20-21 21-25 2-50"
					stroke="#ffffff"
					strokeWidth="6"
				/>
				<path
					className="auth-steam"
					d="M48-13c-17-16 13-20 6-38"
					stroke="#ffffff"
					strokeWidth="5"
				/>
				<path d="M10 13c-47-8-45 44 3 38" stroke="#ffcd86" strokeWidth="13" />
			</g>
			<path d="M0 3h75v39q0 36-37 36T0 42Z" fill="#f9ac60" />
			<path d="M4 4h57v37q0 24-16 35Q4 77 4 37Z" fill="#ffd38e" />
			<ellipse
				cx="37"
				cy="3"
				fill="#8f5742"
				rx="37"
				ry="6"
				stroke="#ffe0a7"
				strokeWidth="5"
			/>
		</g>
		<g transform="translate(475 401)">
			<rect fill="var(--forest-teal)" height="32" rx="6" width="158" y="29" />
			<path d="M0 34h146q-5 12 0 22H0Z" fill="#f8d9b1" />
			<rect fill="#307862" height="29" rx="5" width="128" x="15" />
			<path d="M143 5H30q-4 9 0 18h113Z" fill="#fff3dc" />
			<path d="M24 15h75m-89 30h64" stroke="#dca785" strokeWidth="2" />
			<g transform="translate(81 -66)">
				<g fill="var(--leaf)">
					<path d="M-3 16q-59-31-54-77 50-4 54 77ZM-6 2q-11-104 31-111Q57-67-6 2Z" />
					<path d="M2 10q12-67 61-65Q66-4 2 10Z" />
				</g>
				<path
					d="M-1 21Q1-41 17-82M0 24q-13-44-40-67M0 18q14-34 45-56"
					fill="none"
					stroke="var(--vein)"
					strokeLinecap="round"
					strokeWidth="4"
				/>
				<path d="M-41 5h82l-9 48q-2 13-15 13h-34q-13 0-15-13Z" fill="#e2aa73" />
				<path d="M-40 14h55L7 66h-23q-14 0-16-14Z" fill="#fdd5a3" />
				<rect fill="#ffe8cc" height="17" rx="6" width="93" x="-46" />
			</g>
		</g>
		<path
			d="M186 305q-3-15 13-15h240q12 0 14 14l19 144H206Z"
			fill="url(#auth-screen)"
			stroke="#f6fbed"
			strokeLinejoin="round"
			strokeWidth="5"
		/>
		<path d="M200 444h318v6q-1 13-23 13H221q-19 0-21-19Z" fill="#f6fbed" />
		<path d="M200 444h267v6q-2 13-20 13H221q-19 0-21-19Z" fill="#80afa2" />
		<g transform="translate(300 342) skewX(8)">
			<rect fill="var(--forest-green)" height="51" rx="15" width="51" />
			<path
				d="m13 26 9 9 16-19"
				fill="none"
				stroke="#fff5e3"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth="6"
			/>
		</g>
	</g>
);

const Flight = () => (
	<g>
		<path
			className="auth-trail"
			d="M-1200 480Q-410 337-20 353C201 362 191 225 116 267c-57 32-6 127 178 88"
			fill="none"
			stroke="#fff4d9"
			strokeDasharray="9 14"
			strokeLinecap="round"
			strokeWidth="4"
		/>
		<g className="auth-flight">
			<path d="m103 203 525-4-335 146Z" fill="#ecfff4" />
			<path d="m103 203 241 58-32 47Z" fill="#aad3bb" />
			<g transform="translate(211 100) rotate(-10 110 103)">
				<Mascot />
				<g className="mascot-wave">
					<path
						d="M199 154q52-4 62-67"
						fill="none"
						stroke="#399b70"
						strokeLinecap="round"
						strokeWidth="33"
					/>
					<circle cx="263" cy="85" fill="#73cf94" r="21" />
					<path
						d="m249 52-8-11m31 8 4-16m15 29 12-7"
						fill="none"
						stroke="#34865d"
						strokeLinecap="round"
						strokeWidth="6"
					/>
				</g>
			</g>
			<path d="m209 330 419-131-345 260Z" fill="#74b593" />
			<path d="m305 376-22 83 122-113Z" fill="#266357" />
			<path d="m108 294 520-95-250 229Z" fill="url(#auth-wing)" />
			<path d="m108 294 520-95-334 187Z" fill="#f2ffed" />
			<path d="m108 294 520-95-374 170Z" fill="#ffffff" />
			<path
				d="m331 361 23 11 24-39"
				fill="none"
				stroke="var(--forest-teal)"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth="12"
			/>
			<rect
				fill="var(--forest-green)"
				height="57"
				rx="22"
				transform="rotate(-10 254 248)"
				width="44"
				x="232"
				y="228"
			/>
			<rect
				fill="#70ce95"
				height="51"
				rx="22"
				transform="rotate(-10 253 248)"
				width="44"
				x="231"
				y="228"
			/>
			<path
				d="M143 407l62-13m-30 43 39-9"
				stroke="#fff2d0"
				strokeLinecap="round"
				strokeWidth="5"
			/>
		</g>
	</g>
);

export const AuthScene = ({ creating }: { creating: boolean }) => (
	<aside className="auth-preview">
		<div aria-hidden="true" className="auth-sky" />
		<h2>
			{creating ? "Small steps," : "Pick up where"}
			<span>{creating ? "big plans." : "you left off."}</span>
		</h2>
		<div className="auth-picture">
			<Landscape />
			{!creating && <div className="auth-table" />}
			<svg
				aria-hidden="true"
				className="auth-illustration"
				preserveAspectRatio="xMidYMax meet"
				viewBox="0 0 720 560"
			>
				<defs>
					<linearGradient id="auth-mascot" x2="0.26" y2="1">
						<stop stopColor="#ace5a6" />
						<stop offset=".54" stopColor="#69c394" />
						<stop offset="1" stopColor="var(--forest-green)" />
					</linearGradient>
					<linearGradient id="auth-screen" x2=".3" y2="1">
						<stop stopColor="#fdfef1" />
						<stop offset="1" stopColor="#bbd5cf" />
					</linearGradient>
					<linearGradient id="auth-wing" x2=".15" y2="1">
						<stop stopColor="#fbfdf3" />
						<stop offset="1" stopColor="#b9dfcf" />
					</linearGradient>
					<path
						d="M0-15C2-4 4-2 13 0 4 2 2 4 0 15-2 4-4 2-13 0-4-2-2-4 0-15Z"
						id="auth-star"
					/>
				</defs>
				<g transform="translate(593 72)">
					<circle fill="#ffde75" opacity=".1" r="86" />
					<circle fill="#ffde75" opacity=".17" r="67" />
					<circle className="auth-sun" fill="#fff7bd" r="48" />
					<path
						className="auth-moon"
						d="M-4-45A46 46 0 1 0 43 13 42 42 0 0 1-4-45Z"
						fill="#fff1bc"
					/>
				</g>
				<g fill="#ffffff">
					<use className="auth-spark" href="#auth-star" x="141" y="61" />
					<use className="auth-spark" href="#auth-star" x="441" y="38" />
					<use className="auth-spark" href="#auth-star" x="197" y="159" />
					<use className="auth-spark" href="#auth-star" x="671" y="140" />
				</g>
				{creating ? <Flight /> : <Desk />}
			</svg>
		</div>
	</aside>
);

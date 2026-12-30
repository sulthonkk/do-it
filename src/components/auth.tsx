import { Link } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { useState } from "react";
import {
	minimumPasswordLength,
	passwordLengthMessage,
} from "../password-policy";
import { login, register } from "../server/data";
import { AuthScene } from "./auth-scene";
import { Brand } from "./landing";
import "./auth.css";

interface AuthProps {
	mode: "login" | "register";
	onSuccess: (user: { id: string; email: string }) => Promise<void>;
}

const icons = {
	mail: "M5 4.5h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM3.5 6l7.3 5.7a2 2 0 0 0 2.4 0L20.5 6",
	lock: "M6.5 10h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM7.5 10V7a4.5 4.5 0 1 1 9 0v3M12 14.5v2",
	show: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z",
	hide: "m3 3 18 18M9 5.5Q10.5 5 12 5c6.5 0 10 7 10 7s-1.2 2.2-3.2 4M6 7.1C3.5 9 2 12 2 12s3.5 7 10 7q2.4 0 4.3-.9M10 10a3 3 0 0 0 4 4",
	sun: "M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
	moon: "M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z",
	next: "M4 12h16m-7-7 7 7-7 7",
	check: "M4 12l5 5L20 6",
};

const Icon = ({ name }: { name: keyof typeof icons }) => (
	<svg
		aria-hidden="true"
		className={`auth-icon-${name}`}
		fill="none"
		height="20"
		stroke="currentColor"
		strokeLinecap="round"
		strokeLinejoin="round"
		strokeWidth="1.8"
		viewBox="0 0 24 24"
		width="20"
	>
		<path d={icons[name]} />
	</svg>
);

const accountMessages = new Set([
	"Too many attempts. Please try again later.",
	"Enter a valid email address.",
	passwordLengthMessage,
	"This email is already registered.",
	"Incorrect email or password.",
	"Could not create your account. Please try again.",
]);

const AuthForm = ({ mode, onSuccess }: AuthProps) => {
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [revealed, setRevealed] = useState(false);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const creating = mode === "register";
	const submitLabel = creating ? "Create account" : "Sign in";
	const buttonText = busy ? "Please wait…" : submitLabel;
	const submit = async (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (busy) {
			return;
		}
		setBusy(true);
		setError("");
		try {
			const authenticate = creating ? register : login;
			const user = await authenticate({ data: { email, password } });
			await onSuccess(user);
		} catch (cause) {
			setError(
				cause instanceof Error && accountMessages.has(cause.message)
					? cause.message
					: "Something went wrong. Please try again."
			);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="auth-card">
			<h1>{creating ? "Create your account" : "Welcome back"}</h1>
			<p>
				{creating
					? "Plan your first day with Do-it."
					: "Sign in to your Do-it workspace."}
			</p>
			<form aria-busy={busy} onSubmit={submit}>
				<div className="auth-field">
					<label htmlFor="auth-email">Email</label>
					<div className="auth-control">
						<Icon name="mail" />
						<input
							autoComplete="email"
							id="auth-email"
							name="email"
							onChange={(event) => setEmail(event.target.value)}
							placeholder="you@example.com"
							required
							type="email"
							value={email}
						/>
					</div>
				</div>
				<div className="auth-field">
					<label htmlFor="auth-password">Password</label>
					<div className="auth-control">
						<Icon name="lock" />
						<input
							aria-describedby={creating ? "password-hint" : undefined}
							autoComplete={creating ? "new-password" : "current-password"}
							id="auth-password"
							minLength={creating ? minimumPasswordLength : 1}
							name="password"
							onChange={(event) => setPassword(event.target.value)}
							placeholder={
								creating ? "Create a password" : "Enter your password"
							}
							required
							type={revealed ? "text" : "password"}
							value={password}
						/>
						<button
							aria-label={revealed ? "Hide password" : "Show password"}
							className="auth-visibility"
							onClick={() => setRevealed(!revealed)}
							type="button"
						>
							<Icon name="show" />
							<Icon name="hide" />
						</button>
					</div>
					{creating && (
						<small
							className="auth-hint"
							data-met={password.length >= minimumPasswordLength}
							id="password-hint"
						>
							<span>
								<Icon name="check" />
							</span>
							At least {minimumPasswordLength} characters
						</small>
					)}
				</div>
				{Boolean(error) && (
					<div className="auth-error" role="alert">
						{error}
					</div>
				)}
				<button className="auth-submit" disabled={busy} type="submit">
					{buttonText}
					<span aria-hidden="true" className="auth-status">
						<Icon name="next" />
					</span>
				</button>
			</form>
			<div className="auth-switch">
				{creating ? "Already have an account?" : "New to Do-it?"}{" "}
				<Link search={{ auth: creating ? "login" : "register" }} to="/">
					{creating ? "Log in" : "Create account"}
				</Link>
			</div>
		</div>
	);
};

export const Auth = ({ mode, onSuccess }: AuthProps) => {
	const [dark, setDark] = useState(false);
	const themeLabel = dark ? "Switch to light mode" : "Switch to dark mode";

	return (
		<main className={`app ${dark ? "dark" : "light"} auth-page`}>
			<header className="auth-header">
				<Brand />
				<button
					aria-label={themeLabel}
					className="theme-auth"
					onClick={() => setDark(!dark)}
					title={themeLabel}
					type="button"
				>
					<Icon name={dark ? "sun" : "moon"} />
				</button>
			</header>
			<AuthForm key={mode} mode={mode} onSuccess={onSuccess} />
			<AuthScene creating={mode === "register"} />
		</main>
	);
};

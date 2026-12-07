export const extractErrorMessage = async (
	response: Response,
	defaultMessage: string,
): Promise<string> => {
	try {
		const errorBody = await response.json();

		if (typeof errorBody === "string") {
			return errorBody;
		}

		if (typeof errorBody?.message === "string") {
			return errorBody.message;
		}

		const error = errorBody?.error ?? errorBody?.details;

		if (typeof error === "string") {
			return error;
		}

		const messages: string[] = [];

		const addIssueMessages = (issues: unknown) => {
			if (Array.isArray(issues)) {
				issues.forEach((issue) => {
					if (!issue) return;
					if (typeof issue.message === "string") {
						const path = Array.isArray(issue.path)
							? issue.path.join(".")
							: undefined;
						messages.push(
							path && path.length > 0
								? `${path}: ${issue.message}`
								: issue.message,
						);
					} else if (typeof issue === "string") {
						messages.push(issue);
					}
				});
			}
		};

		if (Array.isArray(errorBody?.details)) {
			addIssueMessages(errorBody.details);
		}

		if (Array.isArray(error?.issues)) {
			addIssueMessages(error.issues);
		}

		if (messages.length > 0) {
			return messages.join("; ");
		}

		if (typeof error === "object" && error !== null) {
			const parts = Object.entries(error)
				.filter(([, value]) => value != null)
				.map(([key, value]) => `${key}: ${String(value)}`);
			if (parts.length > 0) {
				return parts.join("; ");
			}
		}
	} catch {}

	return `${defaultMessage}（状态 ${response.status}）`;
};

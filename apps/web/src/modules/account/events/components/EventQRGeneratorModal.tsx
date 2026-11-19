"use client";

import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { useTranslations } from "next-intl";
import QRCode from "react-qr-code";

interface EventQRGeneratorModalProps {
	isOpen: boolean;
	onClose: () => void;
	eventId: string;
}

export function EventQRGeneratorModal({
	isOpen,
	onClose,
	eventId,
}: EventQRGeneratorModalProps) {
	const t = useTranslations("events.manage");

	return (
		<Dialog open={isOpen} onOpenChange={onClose}>
			<DialogContent className="max-w-[min(512px,95vw)] mx-auto">
				<DialogHeader>
					<DialogTitle>{t("eventQR.title")}</DialogTitle>
					<DialogDescription className="text-center">
						{t("eventQR.description")}
					</DialogDescription>
				</DialogHeader>
				<div className="py-4 flex justify-center px-4">
					<div className="flex flex-col items-center w-full">
						<QRCode
							value={`${window.location.origin}/events/${eventId}/checkin`}
							size={Math.min(256, window.innerWidth - 120)}
							className="max-w-full h-auto"
						/>
					</div>
				</div>
				<div className="space-y-2 px-4 text-center text-[13px] leading-[1.6] text-hh-muted">
					<p>{t("eventQR.shareDesc")}</p>
					<div className="break-all rounded-[14px] bg-hh-fill p-2 text-xs tabular-nums">
						{`${window.location.origin}/events/${eventId}/checkin`}
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}

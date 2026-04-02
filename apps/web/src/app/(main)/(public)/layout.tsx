import { ConditionalFooter } from "@/modules/public/shared/components/ConditionalFooter";
import { AppSidebar } from "@/modules/public/shared/components/AppSidebar";
import { MobileCategoryNav } from "@/modules/public/shared/components/MobileCategoryNav";
import { TabBar } from "@/modules/public/shared/components/TabBar";
import { SidebarProvider } from "@community/ui/ui/sidebar";
import type { PropsWithChildren } from "react";

export default async function MarketingLayout({ children }: PropsWithChildren) {
	return (
		<SidebarProvider>
			<AppSidebar />
			<main className="relative flex min-h-screen w-full flex-1 flex-col pb-24 lg:pb-0">
				<MobileCategoryNav />
				{children}
				<ConditionalFooter />
			</main>
			<TabBar />
		</SidebarProvider>
	);
}

import Tooltip from "@/components/Tooltip";
import { X } from "@deemlol/next-icons";

interface ErrorOverlayProps {
    error: string;
    onClose: () => void;
}

export default function ErrorOverlay({ error, onClose }: ErrorOverlayProps) {
    return (
        <div className="fixed inset-0 z-[999] bg-black/75 backdrop-blur-sm grid place-items-center">
            <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 max-w-xl w-fit px-4 py-2 bg-traffic-red text-white rounded-md text-center">
                {error}
            </div>

            {onClose && (
                <Tooltip text="Close">
                    <button
                        onClick={onClose}
                        className="cursor-pointer fixed top-4 right-4 p-1 rounded hover:bg-white/10 transition-colors"
                        aria-label="Close error overlay"
                    >
                        <X className="size-8 text-white" />
                    </button>
                </Tooltip>
            )}
        </div>
    );
}
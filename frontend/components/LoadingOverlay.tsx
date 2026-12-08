
export default function LoadingOverlay() {
    return (
        <div className="fixed inset-0 w-full min-h-full z-50 bg-black/10 backdrop-blur-sm grid place-items-center">
            <div className="integrity-trace">
                <div style={{ background: 'rgb(0, 51, 141)',   animationDelay: '0.1s' }} />
                <div style={{ background: 'rgb(30, 73, 226)',  animationDelay: '0.2s' }} />
                <div style={{ background: 'rgb(0, 184, 245)', animationDelay: '0.3s' }} />
                <div style={{ background: 'rgb(114, 19, 234)',animationDelay: '0.4s' }} />
                <div style={{ background: 'rgb(81, 13, 188)', animationDelay: '0.5s' }} />
            </div>
        </div>
    );
}
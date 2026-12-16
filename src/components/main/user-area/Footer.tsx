import dayjs from "dayjs";

export default function FooterUserArea() {
    return (
        <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs px-4 sm:px-8 py-3.5 mt-6 text-center sm:text-left">
            <p className="text-[11px] sm:text-xs text-gray-400">
                Copyright &copy; BBPOM di Mataram {dayjs().format("YYYY")} All rights reserved
            </p>
        </div>
    )
}
import React from "react";

interface Props {
  show: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const WarningModal: React.FC<Props> = ({ show, onClose, onConfirm }) => {
  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-neutral-900 rounded-lg shadow-lg p-6 w-[500px] text-[13px]">
        <h2 className="text-[16px] mb-4 text-black">
          Evidence of business risk acceptance/exception has not been uploaded
        </h2>
        <p className="mb-6 text-gray-700 dark:text-gray-300">
          Evidence of business risk acceptance/exemption has not been uploaded.
          <br />
          <br />
          Business risk acceptance or business exemption is required before a
          SAR/ATO can be issued with Medium or High residual risk. The Solution
          Review Coordinator will be required to upload evidence of this prior
          to SAR/ATO publication.
          <br />
          <br />
          Do you want to proceed?
        </p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="cursor-pointer px-4 py-2 bg-neutral-300 text-black rounded-md"
          >
            No
          </button>
          <button
            onClick={onConfirm}
            className="cursor-pointer px-4 py-2 bg-brand-blue text-white rounded-md"
          >
            Yes
          </button>
        </div>
      </div>
    </div>
  );
};

export default WarningModal;

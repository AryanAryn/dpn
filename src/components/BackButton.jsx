import { useNavigate } from 'react-router-dom';

export function BackButton() {
    const navigate = useNavigate();

    function handleBack() {
        if (window.history.state?.idx > 0) {
            navigate(-1);
        } else {
            navigate('/');
            window.scrollTo(0, 0);
        }
    }

    return (
        <div className="page-back-actions">
            <button type="button" className="page-back" onClick={handleBack}>
                ← Back
            </button>
        </div>
    );
}

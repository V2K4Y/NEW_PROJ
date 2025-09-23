import { MdArrowBackIosNew } from 'react-icons/md';
import { useTranslation } from 'react-i18next';

const EGBackArrow = ({ onClick }) => {
    const {i18n} = useTranslation();

    return (
        <div style={{ display: 'inline-block', paddingLeft: '4px', paddingRight: '10px' }} onClick={onClick}>
            <MdArrowBackIosNew style={{ transform: i18n.language === 'ar' ? 'rotate(180deg)' : ''}}/>
        </div>
    )
}

export default EGBackArrow;
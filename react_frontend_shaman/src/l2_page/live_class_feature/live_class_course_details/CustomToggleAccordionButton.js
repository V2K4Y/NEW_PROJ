import { useContext } from "react";
import { importAllImages } from "../../../Constant";
import { AccordionContext, useAccordionButton } from "react-bootstrap";
import styles from './CustomToggleAccordionButton.module.css';

const images = importAllImages(require.context('../assets', false, /\.(gif|jpe?g|svg)$/));

export default function CustomToggleAccordionButton({ subject_name, teacher_name, eventKey, translate, app_language, is_live_class_started = false}) {
    // To customize Accordion button
    const { activeEventKey } = useContext(AccordionContext);
    const decoratedOnClick = useAccordionButton(eventKey);
    // 'activeEventKey' stores index of accordion in an array which are active/expanded.
    // And when there is only one subject then 'activeEventKey' stores index '0' as a string(due to 'defaultActiveKey' prop on Accordion) and when we collapse it, it becomes null.
    // So here we are checking both the condition to expand and collapse accordion.
    const is_current_event_key = typeof (activeEventKey) === 'object' && activeEventKey !== null ? activeEventKey.includes(eventKey) : activeEventKey === eventKey;

    return (
        <button type="button" style={{ width: '100%', border: '0' }} onClick={decoratedOnClick}>
            <div className='row' style={{ lineHeight: '1.4' }}>
                <div className='col-10 d-flex flex-column' style={{ paddingRight: '0' }}>
                    <div className='d-flex'>
                        <span className={styles.overflow_text} style={{ fontWeight: '600', textAlign: 'left' }}>{subject_name}</span>
                        {is_live_class_started
                            ? <span className={styles.live_class_started} style={{ marginBottom: '5px', marginInlineStart: '5px' }}>
                                <span className={styles.live_class_text} style={{ marginBottom: '2px'}}></span>
                                <span> {translate('courses.live_class.live')}</span>
                            </span>
                            : null
                        }
                    </div>
                    <span className={styles.overflow_text} style={{ fontSize: '0.9em', textAlign: app_language === 'ar' ? 'right' : 'left' }}>{translate('courses.live_class.by')} {teacher_name}</span>
                </div>
                <div className='col-2 d-flex justify-content-end'>
                    {!is_current_event_key
                        ? <img src={images['plus_circle.svg']} loading='lazy' alt='expand' style={{ width: '1.38em' }} />
                        : <img src={images['minus_circle.svg']} loading='lazy' alt='collapse' style={{ width: '1.38em' }} />
                    }
                </div>
            </div>
        </button>
    );
}
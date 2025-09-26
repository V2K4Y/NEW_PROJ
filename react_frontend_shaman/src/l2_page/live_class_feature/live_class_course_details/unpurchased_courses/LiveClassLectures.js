import styles from './LiveClassLectures.module.css';
import { AiOutlineCalendar, AiOutlineClockCircle, AiOutlineHourglass } from "react-icons/ai";
import { convertTimeIntoHrsMinsOrSecs, formatDate, formatTimeWithLocalizedAMPM } from '../../../../Constant';

const LiveClassLectures = ({ lecture_idx, lecture_name, lecture_date, lecture_duration }) =>{

    return (
        <div style={{ backgroundColor: lecture_idx % 2 === 0 ? "color(srgb 0.835 0.8225 0.8225 / 0.2)" : "white", borderRadius: '0px', boxShadow: '0px 0px 0px 0px', padding: '0.5rem 0.7rem', flex: '1 1 auto' }}>
            <div className='row'>
                <div className={`col-1 ${styles.lecture_no}`}>{`${lecture_idx + 1}.`}</div>
                <div className={`col-11 ${styles.lecture_details}`}>
                    <div className={styles.lecture_title}>{lecture_name}</div>
                    <div>
                        <div className="d-inline-block">
                            <AiOutlineCalendar />
                            <span className={styles.live_class_lecture_icons_text}>
                                &nbsp;{formatDate(lecture_date, false)}
                                <span style={{ fontSize: '1rem', color: 'rgb(33, 37, 41)' }}>&nbsp;|&nbsp;</span>
                            </span>
                        </div>
                        <div className="d-inline-block">
                            <AiOutlineClockCircle />
                            <span className={styles.live_class_lecture_icons_text}>
                                &nbsp;{formatTimeWithLocalizedAMPM(lecture_date)}
                                <span style={{ fontSize: '1rem', color: 'rgb(33, 37, 41)' }}>&nbsp;|&nbsp;</span>
                            </span>
                        </div>
                        <div className="d-inline-block">
                            <AiOutlineHourglass />
                            <span className={styles.live_class_lecture_icons_text}>{convertTimeIntoHrsMinsOrSecs(lecture_duration)}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default LiveClassLectures

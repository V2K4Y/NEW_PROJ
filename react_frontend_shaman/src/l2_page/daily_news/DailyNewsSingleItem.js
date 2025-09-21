import { useState } from 'react';
import { Card } from 'react-bootstrap';
import styles from './DailyNewsSingleItem.module.css';
import { BASE_URL } from '../../Constant';
import dateFormat from 'dateformat';
import CardImages from '../../general_components/CardImage';

const DailyNewsSingleItem = ({ data }) => {

    const [show_more_button, setShowMoreButton] = useState(false);
    const [show_more_button_text, setShowMoreButtonText] = useState("See more");

    const showMoreOnClick = () => {
        setShowMoreButton(prev => {
            const new_state = !prev;
            setShowMoreButtonText(new_state ? "See less" : "See more");
            return new_state;
        });
    }

    return (
        <Card.Body className={styles.dn_data_cards}>
            <div className={styles.dn_heading}>{data[1]}</div>
            <div className={styles.dn_img}>
                <CardImages image_src={`${BASE_URL}/${data[4]}`} />
            </div>
            {show_more_button ? <div className={styles.dn_content}>{data[2]}</div> : <div className={styles.dn_content}>{data[2].slice(0, 200) + "..."}</div>}
            <div className={styles.dn_show_more} onClick={() => showMoreOnClick()} >{show_more_button_text}</div>
            <hr />
            <div className={styles.dn_date}>{dateFormat(data[3], "mmm d, yyyy")}</div>
        </Card.Body>
    )
}

export default DailyNewsSingleItem
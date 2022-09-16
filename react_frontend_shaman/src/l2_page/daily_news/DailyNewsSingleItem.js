import React, { Component } from 'react';
import { Card } from 'react-bootstrap';
import styles from './DailyNewsSingleItem.module.css';
import { BASE_URL } from '../../Constant';

export class DailyNewsSingleItem extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_more_button: false,
            show_more_button_text: "See more"
        }
    }

    localDatetimeString = function (date) {
        // Generate a user friendly, readable & local time from a string version of standard timestamp

        // Date format of 'date' is similar to "2019-05-19 09:56:02.501468+00:00" which gives Deprication warning in some 
        // browser, on changing it to locale date. Hence it is good to convert date into recognized RFC2822 or ISO format 
        // which is like (YYYY MM DD hh:mm:ss UTC). Here timezone offset and milliseconds, which is provided in 'date' should 
        // be omitted.
        date = (date.split('.')[0].replace(/-/g, ' ') + "UTC");
        let options = { year: 'numeric', month: 'short', day: 'numeric' };
        return (new Date(date)).toLocaleDateString("en-US", options);
    }

    showMoreOnClick() {
        this.setState({ show_more_button: !this.state.show_more_button });
        if (!this.state.show_more_button) {
            this.setState({ show_more_button_text: "See less" });
        }
        else {
            this.setState({ show_more_button_text: "See more" });
        }
    }

    render() {
        return (
            <Card.Body className={styles.dn_data_cards}>
                <div className={styles.dn_heading}>{this.props.data[1]}</div>
                <img className={styles.dn_img} src={`${BASE_URL}${this.props.data[4]}`} alt="daily_news_img"></img>
                {this.state.show_more_button ? <div className={styles.dn_content}>{this.props.data[2]}</div> : <div className={styles.dn_content}>{this.props.data[2].slice(0, 200) + "..."}</div>}
                <div className={styles.dn_show_more} onClick={() => this.showMoreOnClick()} >{this.state.show_more_button_text}</div>
                <hr />
                <div className={styles.dn_date}>{this.localDatetimeString(this.props.data[3])}</div>
            </Card.Body>
        )
    }
}

export default DailyNewsSingleItem
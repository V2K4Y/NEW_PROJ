import React, { Component } from 'react';
import { Card } from 'react-bootstrap';
import styles from './DailyNewsSingleItem.module.css';
import { BASE_URL } from '../../Constant';
import dateFormat from 'dateformat';
import CardImages from '../../general_components/CardImage';

export class DailyNewsSingleItem extends Component {
    constructor(props) {
        super(props)

        this.state = {
            show_more_button: false,
            show_more_button_text: "See more"
        }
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
                <div className={styles.dn_img}>
                    <CardImages image_src={`${BASE_URL}/${this.props.data[4]}`} />
                </div>
                {this.state.show_more_button ? <div className={styles.dn_content}>{this.props.data[2]}</div> : <div className={styles.dn_content}>{this.props.data[2].slice(0, 200) + "..."}</div>}
                <div className={styles.dn_show_more} onClick={() => this.showMoreOnClick()} >{this.state.show_more_button_text}</div>
                <hr />
                <div className={styles.dn_date}>{dateFormat(this.props.data[3], "mmm d, yyyy")}</div>
            </Card.Body>
        )
    }
}

export default DailyNewsSingleItem
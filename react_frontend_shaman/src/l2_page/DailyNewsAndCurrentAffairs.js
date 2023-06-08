import { Component, createRef } from 'react';
import styles from './DailyNewsAndCurrentAffairs.module.css'
import { error_dialog_button } from '../Constant';
import { Modal } from 'react-bootstrap';
import CurrentAffairsImg from './l2_assets/current_affairs.png';
import DailyNewsImg from './l2_assets/daily_news.png';
import CurrentAffairs from './current_affairs/CurrentAffairs';
import DailyNews from './daily_news/DailyNews';

export class DailyNewsAndCurrentAffairs extends Component {
    constructor(props) {
        super(props)
        this.ref_current_affair = createRef();
        this.daily_news_ref = createRef();
        this.state = {
            show_dn_ca_error_dialog: null
        };
    }

    showDailyNewsCurrentAffairsErrorDialog(feature_name) {
        // To show the message dialog if no daily news or current affairs available
        this.setState({ show_dn_ca_error_dialog: feature_name });
    }

    openDailyNewsPage() {
        if (this.props.dn_data.length === 0) {
            this.showDailyNewsCurrentAffairsErrorDialog('daily news');
            return;
        }
        this.daily_news_ref.current.toggleDailyNewsModal();
    }

    openCaListPage() {
        if (this.props.ca_list_data.length === 0) {
            this.showDailyNewsCurrentAffairsErrorDialog('current affairs');
            return;
        }
        this.ref_current_affair.current.toggleCurrentAffairListModal();
    }

    render() {
        return (
            <>
                <div className={`row ${styles.daily_news_current_affairs_container}`}>
                    <div className="col-6 text-center">
                        <div className={styles.image_container} onClick={() => this.openDailyNewsPage()}>
                            <img className={styles.image} src={DailyNewsImg} alt="daily_news" ></img>
                        </div>
                        <div className={styles.text}>Daily News</div>
                    </div>
                    <div className="col-6 text-center" onClick={() => this.openCaListPage()} >
                        <div className={styles.image_container}>
                            <img className={styles.image} src={CurrentAffairsImg} alt="current_affairs"></img>
                        </div>
                        <div className={styles.text}>Current Affairs</div>
                    </div>
                </div>
                <CurrentAffairs ref={this.ref_current_affair} ca_list_data={this.props.ca_list_data} concatNewCurrentAffairPageData={this.props.concatNewCurrentAffairPageData} hide_ca_mini_list={true} />
                <DailyNews ref={this.daily_news_ref} dn_data={this.props.dn_data} concatDailyNewsPageData={this.props.concatDailyNewsPageData} hide_ca_mini_list={true} />
                <Modal show={this.state.show_dn_ca_error_dialog !== null} centered={true}>
                    <Modal.Body style={{ textAlign: 'center' }}>No {this.state.show_dn_ca_error_dialog} are available currently. Please check back later.</Modal.Body>
                    <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                        <button style={error_dialog_button} onClick={() => { this.setState({ show_dn_ca_error_dialog: null }) }}>OK</button>
                    </Modal.Footer>
                </Modal>
            </>
        )
    }
}

export default DailyNewsAndCurrentAffairs
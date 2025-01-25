import { Component, createRef } from 'react';
import styles from './DailyNewsAndCurrentAffairs.module.css'
import { error_dialog_button } from '../Constant';
import { Modal } from 'react-bootstrap';
import CurrentAffairsImg from './l2_assets/current_affairs.webp';
import DailyNewsImg from './l2_assets/daily_news.webp';
import CurrentAffairs from './current_affairs/CurrentAffairs';
import DailyNews from './daily_news/DailyNews';

export class DailyNewsAndCurrentAffairs extends Component {
    constructor(props) {
        super(props)
        this.ref_current_affair = createRef();
        this.daily_news_ref = createRef();
        this.state = {
            dn_ca_error_dialog_msg: null,
            dn_data: []
        };
    }

    showDailyNewsCurrentAffairsErrorDialog(feature_name) {
        // To show the message dialog if no daily news or current affairs available
        this.setState({ dn_ca_error_dialog_msg: feature_name });
    }

    async openDailyNewsPage() {
        await this.props.concatDailyNewsPageData(1, (data) => {
            this.setState({
                dn_data: this.state.dn_data.concat(data)
            }, () => {
                if (this.state.dn_data.length === 0) {
                    this.showDailyNewsCurrentAffairsErrorDialog('daily news');
                    return;
                }
                this.daily_news_ref.current.toggleDailyNewsModal();
            });
        });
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
                <div className={styles.dn_ca_heading}> STAY UPDATED WITH THESE FEATURES </div>
                <div className={`row flex-nowrap overflow-auto ${styles.daily_news_current_affairs_container}`} style={{ minHeight: '100px'}}>
                    <div className="col-11 col-md-6 col-sm-6 text-center">
                        <div onClick={() => this.openDailyNewsPage()}>
                            <img className={styles.image} src={DailyNewsImg} width="100%" height="100%" loading='lazy' alt="daily_news" ></img>
                        </div>
                    </div>
                    <div className="col-11 col-md-6 col-sm-6 text-center" onClick={() => this.openCaListPage()} >
                        <div>
                            <img className={styles.image} width="100%" height="100%" src={CurrentAffairsImg} loading='lazy' alt="current_affairs"></img>
                        </div>
                    </div>
                </div>
                <CurrentAffairs ref={this.ref_current_affair} ca_list_data={this.props.ca_list_data} concatNewCurrentAffairPageData={this.props.concatNewCurrentAffairPageData} hide_ca_mini_list={true} />
                <DailyNews ref={this.daily_news_ref} dn_data={this.state.dn_data} concatDailyNewsPageData={(page_no) => { this.props.concatDailyNewsPageData(page_no) }} hide_ca_mini_list={true} />
                <Modal show={this.state.dn_ca_error_dialog_msg !== null} centered={true}>
                    <Modal.Body style={{ textAlign: 'center' }}>No {this.state.dn_ca_error_dialog_msg} are available currently. Please check back later.</Modal.Body>
                    <Modal.Footer style={{ padding: '0.4rem', justifyContent: 'center' }}>
                        <button style={error_dialog_button} onClick={() => { this.setState({ dn_ca_error_dialog_msg: null }) }}>OK</button>
                    </Modal.Footer>
                </Modal>
            </>
        )
    }
}

export default DailyNewsAndCurrentAffairs
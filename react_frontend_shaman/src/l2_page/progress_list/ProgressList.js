import { Component } from 'react';
import { Card } from 'react-bootstrap';
import styles from './ProgressList.module.css';
import { CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

export class ProgressList extends Component {
    constructor(props) {
        super(props);

    }
  
    openTestTab = (l3_id) => {
        this.props.tabSwitch(1,l3_id);
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={styles.test_series_heading}> TEST SERIES</div>
                    <div className={styles.test_series_sub_content}>Complete prepration with latest exam pattern</div>
                    <div className={`row text-center ${styles.progress_list_container}`}>
                        <div className={styles.scroller_app}>
                            <ul className={`${styles.hs} ${styles.full} ${styles.no_scrollbar}`}>
                                {this.props.l3_insight.map((data, idx) => {
                                    return (
                                        <li className={`${styles.item} ${styles.progress_cards_width}`}  key={`progress_list${idx}`}>
                                            <Card className={styles.circular_progress_bar_container}>
                                                <div className={styles.circular_progress_cards_heading} >{data[0]}</div>
                                                <div className={styles.circle_container} style={{ width: 70, height: 70 }}>
                                                    <CircularProgressbar value={data[1] * 100 / data[2]} text={`${data[1]}/${data[2]}`} />
                                                </div>
                                                <button onClick={() => this.openTestTab(data[3])} style={{ display: data[1] === 0 ? 'block' : 'none' }} className={styles.start_button}> Start </button>
                                                <button onClick={() => this.openTestTab(data[3])} style={{ display: data[1] !== 0 ? 'block' : 'none' }} className={styles.start_button}> Resume </button>
                                            </Card>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default ProgressList